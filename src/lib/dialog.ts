const dialog = document.querySelector<HTMLDialogElement>('#dialog')!;
const title = document.querySelector<HTMLElement>('#dialog-title')!;
const content = document.querySelector<HTMLElement>('#dialog-content')!;

export function openDialog(heading: string, ...body: Node[]) {
  title.textContent = heading;
  content.replaceChildren(...body);
  if (!dialog.open) dialog.showModal();
}

export function closeDialog() {
  if (dialog.open) dialog.close();
}
