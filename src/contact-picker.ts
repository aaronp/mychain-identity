import { parseCard } from './contact-card'
import type { ContactNetwork } from './pods'

export const pickerStyle = `<style>
  .people{max-height:25vh;overflow:auto;margin:6px 0}
  .people label:not([hidden]){display:flex;align-items:center;gap:10px;margin:0;padding:8px;border-bottom:1px solid #8995aa33}
  .people label:has(:checked){background:#09645412}
  .people label input{width:auto;flex:none;margin:0}
  .people span{flex:1;min-width:0;overflow-wrap:anywhere}
</style>`

export function contactPicker(root: HTMLElement, contacts: ContactNetwork['contacts'], checked: string[],
  describe: (id: string) => string, update: (ids: string[]) => void) {
  root.innerHTML = `<label>Search contacts<input type="search" placeholder="Name, nickname or @handle"></label>
    <div class="people"></div><small hidden>No matches</small>`
  const search = root.querySelector('input')!
  const people = root.querySelector<HTMLElement>('.people')!
  for (const person of contacts) {
    const card = parseCard(person.details)
    const label = document.createElement('label')
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.value = person.entity
    input.checked = checked.includes(person.entity)
    const name = document.createElement('span')
    name.textContent = [person.name, card.nickname, card.handle && '@' + card.handle,
      card.profileURL && new URL(card.profileURL).host].filter(Boolean).join(' · ')
    label.append(input, name, describe(person.entity))
    people.append(label)
  }
  const selected = () => Array.from(people.querySelectorAll<HTMLInputElement>('input:checked'), el => el.value)
  search.oninput = () => {
    const term = search.value.trim().toLowerCase()
    for (const row of people.querySelectorAll('label')) row.hidden = !row.textContent?.toLowerCase().includes(term)
    root.querySelector('small')!.hidden = !!people.querySelector('label:not([hidden])')
  }
  search.onkeydown = event => { if (event.key === 'Enter') event.preventDefault() }
  people.onchange = () => update(selected())
  if (!contacts.length) people.append('Add a contact in Contacts first.')
  update(selected())
  return selected
}
