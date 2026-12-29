// Runs in the page itself, before its scripts. WebKit ignores window.print() inside an app, so it
// is handed to the app (mail-watch.js listens). A frame can't be printed on its own: it opens as a
// window, where it can.
if (location.hostname !== 'accounts.google.com') {
  window.print =
    window === window.top
      ? () => void document.dispatchEvent(new Event('bloodtray-print'))
      : () => void window.open(location.href)
}

// Passkeys: WebKit can't use them inside an app, so the app asks the person's phone for the
// signature (src/passkey.blood). A request goes to mail-watch.js as an event, and its answer comes
// back as one. Autofill (`conditional`) stays with WebKit: nobody asked for anything yet.
if (window === window.top && window.isSecureContext && window.PublicKeyCredential) {
  const native = CredentialsContainer.prototype.get
  const encode = (source) => {
    const bytes = ArrayBuffer.isView(source)
      ? new Uint8Array(source.buffer, source.byteOffset, source.byteLength)
      : new Uint8Array(source)
    return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
  }
  const decode = (text) =>
    Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0)).buffer
  const fire = (name, detail) => document.dispatchEvent(new CustomEvent(name, { detail }))

  /** An object that passes for one of WebKit's own `type`, with these properties. */
  const like = (type, properties) =>
    Object.create(
      type.prototype,
      Object.fromEntries(Object.entries(properties).map(([name, value]) => [name, { value, enumerable: true }])),
    )

  const credential = (answer) =>
    like(PublicKeyCredential, {
      id: answer.credential,
      rawId: decode(answer.credential),
      type: 'public-key',
      authenticatorAttachment: 'cross-platform',
      response: like(AuthenticatorAssertionResponse, {
        clientDataJSON: decode(answer.clientData),
        authenticatorData: decode(answer.authData),
        signature: decode(answer.signature),
        userHandle: answer.user ? decode(answer.user) : null,
      }),
      getClientExtensionResults: () => ({}),
      toJSON: () => ({
        id: answer.credential,
        rawId: answer.credential,
        type: 'public-key',
        authenticatorAttachment: 'cross-platform',
        response: {
          clientDataJSON: answer.clientData,
          authenticatorData: answer.authData,
          signature: answer.signature,
          ...(answer.user && { userHandle: answer.user }),
        },
        clientExtensionResults: {},
      }),
    })

  const ask = ({ publicKey, signal }) =>
    new Promise((resolve, reject) => {
      signal?.throwIfAborted()
      const id = crypto.randomUUID()
      const request = JSON.stringify({
        id,
        rp: publicKey.rpId ?? '',
        challenge: encode(publicKey.challenge),
        allow: (publicKey.allowCredentials ?? []).map((allowed) => encode(allowed.id)),
        verify: publicKey.userVerification !== 'discouraged',
      })
      const finish = () => {
        document.removeEventListener('bloodtray-passkey-answer', onAnswer)
        signal?.removeEventListener('abort', onAbort)
      }
      const onAnswer = (event) => {
        const answer = JSON.parse(event.detail)
        if (answer.id !== id) return
        finish()
        if (answer.credential) resolve(credential(answer))
        else reject(new DOMException('The operation either timed out or was not allowed.', 'NotAllowedError'))
      }
      const onAbort = () => {
        finish()
        fire('bloodtray-passkey-cancel', id)
        reject(signal.reason)
      }
      document.addEventListener('bloodtray-passkey-answer', onAnswer)
      signal?.addEventListener('abort', onAbort)
      fire('bloodtray-passkey', request)
    })

  CredentialsContainer.prototype.get = function get(options) {
    if (!options?.publicKey || options.mediation === 'conditional') return native.call(this, options)
    return ask(options)
  }
}
