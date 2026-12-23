import type { NetworkData } from '../../.active/contacts/ui/graph'
export type { NetworkData }

export function mountNetwork(host: HTMLElement, onSelect: (id: string) => void): {
  render(data: NetworkData, focusId: string): void
  close(): void
}
