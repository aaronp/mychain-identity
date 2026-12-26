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
  footer,.line,nav button,#resources{display:flex;align-items:center;gap:10px}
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
  #signing{padding:14px;border:1px solid var(--line);border-radius:12px;margin-bottom:18px}
  #signing h2{font-size:16px}#signing .tools{display:flex;flex-wrap:wrap;gap:6px}
  #signing code{margin:6px 0}#signing small{display:block;margin-top:6px}
  #signing .assigned{margin:10px 0}#signing button{font-size:12px}
  #identifier{padding:8px 20px;border-top:1px solid var(--line)}
  footer{justify-content:flex-end;padding:13px 20px;border-top:1px solid var(--line);flex-wrap:wrap}
  #remove{color:light-dark(#ba2636,#ff9494);margin-right:auto}
  [role=alert]{padding:8px 18px;margin:0}
  @container(max-width:620px){
    #person{padding:12px}
    #body{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);height:60dvh}
    nav{display:flex;flex-wrap:wrap;gap:1px;padding:4px;min-width:0;border-right:0;border-bottom:1px solid var(--line)}
    nav button{width:auto;padding:7px;font-size:12px;margin:0;flex:auto;justify-content:center}nav svg{display:none}
    section{padding:14px}footer{padding:10px;gap:5px}footer button{font-size:12px;padding:9px}
    #identifier{font-size:10px;padding:6px 10px}.pair{display:block}
  }
</style><main>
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
          <div id="members" hidden>
            <strong>Group members</strong>
            <small>Selected contacts move under this group in the hierarchy. Their keys and access stay unchanged.</small>
            <div id="people"></div><small id="selected" role="status"></small>
          </div>
          <label>Nickname<input name="nickname"></label>
          <label>Notes<textarea name="notes" rows="3"></textarea></label>
          <small>Chain readers can see notes and previous edits.</small>
        </section>
        <section id="profile">
          <div id="resources"></div><div id="signing"></div>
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


// The shell owns placement. Shadow styles keep the controls independent of the active theme.
export const actions = `<style>
  :host{min-width:0}
  div{display:flex;gap:8px;align-items:center}
  span{font:500 12px system-ui;opacity:.8;white-space:nowrap;margin-right:8px}
  button{display:inline-flex;align-items:center;gap:6px;background:transparent;color:inherit;
    border:1px solid color-mix(in srgb,currentColor 25%,transparent);border-radius:9px;
    padding:8px 12px;cursor:pointer;white-space:nowrap;font:600 14px system-ui}
  button[hidden]{display:none}
  button:hover{background:color-mix(in srgb,currentColor 12%,transparent)}
  button:focus-visible{outline:2px solid currentColor;outline-offset:2px}
  #add{background:#096454;color:white;border-color:#ffffff4d}
  #add:hover{background:#087965}
  svg{display:none;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  @media(max-width:1120px){#count{display:none}}
  @media(max-width:860px){
    div{gap:5px}button{padding:8px;font-size:13px}
    button:not(#add){font-size:0;gap:0}svg{display:block}
  }
  @media(max-width:480px){#add svg{display:none}}
  @media(max-width:360px){#add{font-size:0;gap:0}#add svg{display:block}}
</style>
<div role="group" aria-label="Contact actions">
  <span id="count"></span>
  <button id="edit" aria-label="Edit contact" title="Edit contact" hidden>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16 16 4a3 3 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/></svg>Edit contact</button>
  <button id="group" aria-label="New group" title="New group">
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="8" r="3.5"/><path d="M2 20v-2a6 5 0 0 1 12 0v2M14 5a3 3 0 0 1 0 6M18 12v8M14 16h8"/></svg>New group</button>
  <button id="add" aria-label="Add contact" title="Add contact">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M12 4v16"/></svg>Add contact</button>
</div>`
