// One fixed destination for the table, settings and the printed scorecard.
// No widget, referrer, invite code, game data or access to the user's X session.
export const handle = '@kayshen_xu'
const profile = 'https://x.com/' + handle.slice(1)

function followLink(compact = false) {
  const link = document.createElement('a')
  link.className = 'creator-link'
  link.href = profile
  link.target = window.webkit?.messageHandlers?.harbour ? '_self' : '_blank'
  link.rel = 'noopener noreferrer'
  link.referrerPolicy = 'no-referrer'
  link.title = '在 X 上关注 ' + handle
  link.setAttribute('aria-label', link.title + '（在浏览器中打开）')
  link.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.8 1.5h3.6l-8 9.1L24 22.5h-7.5l-5.8-7.3-6.4 7.3H.7l8.3-9.4L0 1.5h7.6l5.1 6.9zM17.5 20.5h2.2L6.6 3.5H4.3z"/></svg><span>关注作者</span>'
  if (!compact) {
    const account = document.createElement('b')
    account.textContent = handle
    link.append(account)
  }
  return link
}

export function installCreator() {
  const tray = document.createElement('div')
  tray.id = 'table-creator'
  tray.append(followLink(true))
  document.body.append(tray)
  const close = document.querySelector('#settings header #x')
  if (close) {
    close.autofocus = true
    close.before(followLink())
  }
  document.querySelector('#score-message')?.after(followLink())
}
