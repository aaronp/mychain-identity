const icons = {
  overview: 'M5 3h14v18H5z M9 8h6M9 12h6M9 16h4',
  profile: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21v-2a8 6 0 0 1 16 0v2',
  connections: 'M11 7a5 5 0 1 0 0 10h1 M13 7a5 5 0 1 1 0 10h-1 M8 12h8',
  hierarchy: 'M9 2h6v6H9z M12 8v4M5 16v-4h14v4M2 16h6v6H2zM16 16h6v6h-6z',
  details: 'M7 6l-5 6 5 6M17 6l5 6-5 6M14 4l-4 16',
}
const section = (id: keyof typeof icons, title: string) => `
  <button type="button" aria-controls="${id}"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[id]}"/></svg>${title}</button>`

export const editor = `<style>
  :host{--line:#8995aa42;--soft:color-mix(in srgb,Canvas 94%,#607ed9);--accent:#096454;display:block;height:100%;min-height:0;font:14px/1.45 system-ui}
  main{display:flex;flex-direction:column;height:100%;padding:0;min-width:0}
  header,footer,.line,nav button,#resources{display:flex;align-items:center;gap:10px}
  header{padding:10px 16px;border-bottom:1px solid var(--line)}
  header strong{font-size:16px}#count{display:block;opacity:.7;font-size:12px}
  button{border-radius:9px;white-space:nowrap;padding:9px 14px}
  .secondary,nav button{background:Canvas;color:CanvasText;border:1px solid var(--line)}
  button:hover{filter:brightness(.94)}button:focus-visible{outline:2px solid #4197c8;outline-offset:1px}
  .push{margin-left:auto}#graph{flex:1;min-height:0;width:100%}
  #legacy{max-height:25%;overflow:auto;padding:10px}article{justify-content:space-between}
  dialog{container-type:inline-size;padding:0;width:min(730px,96%);max-width:none;max-height:96dvh;color:CanvasText;background:Canvas;border-radius:20px;border:1px solid var(--line);box-shadow:0 20px 64px #11182738}
  dialog::backdrop{background:#17213538}
  form{min-width:0;display:flex;flex-direction:column;max-height:94dvh}
  #person{padding:18px 22px;gap:14px;border-bottom:1px solid var(--line)}
  #badge{display:grid;place-items:center;width:48px;height:48px;flex:none;border-radius:14px;overflow:hidden;background:#f2ebfc;color:#8160a8;font-size:18px;font-weight:650}
  #badge img{width:100%;height:100%;object-fit:cover}
  h2{margin:0;font-size:22px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  #kind,#identifier{font:12px ui-monospace,monospace;opacity:.74}#kind{text-transform:uppercase;letter-spacing:.08em;color:light-dark(#5945ae,#b8b2ff)}
  #close{font-size:24px;background:none;color:inherit;padding:0 8px}
  #body{display:grid;grid-template-columns:165px minmax(0,1fr);min-height:0;height:min(390px,54dvh)}
  nav{background:var(--soft);border-right:1px solid var(--line);padding:12px;overflow:auto}
  nav button{background:none;border-color:transparent;opacity:.73;width:100%;font-weight:550;margin:2px 0;padding:9px}
  nav button[aria-pressed=true]{opacity:1;background:Canvas;box-shadow:0 1px 3px #11182716;border-color:var(--line)}
  section{min-width:0;padding:20px 22px;border:0;overflow:auto}
  label{margin:0 0 14px;font-weight:550}
  label input,label select,textarea{width:100%;margin-top:5px;font-weight:400;display:block;padding:9px 11px;background:var(--soft);color:inherit;border:1px solid var(--line);border-radius:8px;font-family:inherit}
  textarea{resize:vertical;font-size:14px}#extra{font:13px/1.6 ui-monospace,monospace}
  .pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(118px,34%);gap:12px}
  #resources{flex-wrap:wrap;margin-bottom:10px}a{color:inherit}#resources code{min-width:0}
  #children{display:flex;flex-direction:column;gap:6px;margin-top:12px}
  #children button{text-align:left;white-space:normal}
  #identifier{padding:8px 20px;border-top:1px solid var(--line)}
  footer{justify-content:flex-end;padding:13px 20px;border-top:1px solid var(--line);flex-wrap:wrap}
  #remove{color:light-dark(#ba2636,#ff9494);margin-right:auto}
  [role=alert]{padding:8px 18px;margin:0}
  @container(max-width:620px){
    header{padding:8px;gap:6px}header button{padding:8px;font-size:12px}header strong{display:none}
    #count{max-width:80px}header{flex-wrap:wrap}
    #person{padding:12px}
    #body{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);height:60dvh}
    nav{display:flex;flex-wrap:wrap;gap:1px;padding:4px;min-width:0;border-right:0;border-bottom:1px solid var(--line)}
    nav button{width:auto;padding:7px;font-size:12px;margin:0;flex:auto;justify-content:center}nav svg{display:none}
    section{padding:14px}footer{padding:10px;gap:5px}footer button{font-size:12px;padding:9px}
    #identifier{font-size:10px;padding:6px 10px}.pair{display:block}
  }
</style><main>
  <header>
    <div><strong>Contacts</strong><span id="count">Loading…</span></div>
    <span class="push"></span><button class="secondary" id="edit" hidden>Edit contact</button>
    <button class="secondary" id="group">New group</button><button id="add">Add contact</button>
  </header>
  <p id="message" role="alert"></p>
  <div id="graph"></div>
  <section id="legacy" hidden><h2>Earlier contacts</h2><div></div></section>
  <dialog aria-labelledby="title">
    <form novalidate autocomplete="off">
      <div id="person" class="line">
        <div id="badge" aria-hidden="true"></div>
        <div style="min-width:0"><span id="kind"></span><h2 id="title"></h2></div>
        <button class="push" type="button" id="close" aria-label="Close card">×</button>
      </div>
      <div id="body">
        <nav aria-label="Contact sections">
          ${section('overview','Overview')}${section('profile','Profile & keys')}${section('connections','Connections')}
          ${section('hierarchy','Hierarchy')}${section('details','Details')}
        </nav>
        <section id="overview">
          <div class="pair">
            <label>Contact name<input name="name" required></label>
            <label>Type<select name="kind"><option>Person</option><option>Group</option><option>Device</option></select></label>
          </div>
          <p id="hint">Enter a name, @username or shared profile URL.</p>
          <label>Nickname<input name="nickname"></label>
          <label>Notes<textarea name="notes" rows="3"></textarea></label>
          <small>Chain readers can see notes and previous edits.</small>
        </section>
        <section id="profile">
          <div id="resources"></div>
          <label>Username<input name="handle" autocapitalize="none"></label>
          <label>Profile URL<input name="profileURL" type="url"></label>
          <label>Picture URL<input name="pictureURL" type="url"></label>
          <label>DID document URL<input name="didURL" type="url"></label>
        </section>
        <section id="connections">
          <p id="empty">Add another contact to create a connection.</p>
          <div id="relationships">
            <p>Linking or unlinking saves immediately.</p>
            <label>Related contact<select id="related"></select></label>
            <button type="button" id="relate"></button>
          </div>
        </section>
        <section id="hierarchy">
          <label>Parent<select id="parent"></select></label>
          <div id="family">
            <div class="line"><strong>Children</strong><button class="secondary push" type="button" id="child">+ Add child</button></div>
            <div id="children"></div>
          </div>
        </section>
        <section id="details">
          <label>Additional details (JSON)<textarea id="extra" name="extra" rows="10" spellcheck="false" placeholder="{}"></textarea></label>
        </section>
      </div>
      <code id="identifier"></code>
      <p role="alert"></p>
      <footer>
        <button type="button" class="secondary" id="remove">Delete</button>
        <button type="button" class="secondary" id="focus">Focus in graph</button>
        <button id="save">Save changes</button>
      </footer>
    </form>
  </dialog>
</main>`
