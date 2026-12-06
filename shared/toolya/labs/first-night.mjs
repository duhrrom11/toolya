import { addChecklistItem, removeChecklistItem } from '../tool-builder/blocks.mjs';

export function progress(items) {
  return items.reduce((done, item) => done + Number(item.checked), 0);
}

export function printList() {
  window.print();
}

const form = typeof document === 'undefined' ? null : document.querySelector('#local-checklist');
if (form) {
  const box = form.querySelector('#custom-items');
  const field = form.querySelector('#item');
  const status = form.querySelector('#progress');
  const meter = form.querySelector('#packing-progress');
  const feedback = form.querySelector('#feedback');
  const add = form.querySelector('#add-item');
  const inputForm = form.querySelector('#custom-entry');
  let labels = [];
  function update() {
    const items = [...form.querySelectorAll('input[type="checkbox"]')];
    const done = progress(items);
    status.textContent = status.dataset.format.replace('{done}', done).replace('{total}', items.length);
    if (meter) { meter.max = Math.max(1, items.length); meter.value = done; }
  }
  function append(label) {
    labels = addChecklistItem(labels, label);
    const li = document.createElement('li');
    const wrapper = document.createElement('label');
    const check = document.createElement('input');
    check.type = 'checkbox';
    wrapper.append(check, document.createTextNode(labels.at(-1)));
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = box.dataset.remove;
    remove.setAttribute('aria-label', box.dataset.remove + ': ' + labels.at(-1));
    remove.addEventListener('click', () => {
      labels = removeChecklistItem(labels, [...box.children].indexOf(li));
      li.remove();
      field.focus();
      update();
    });
    li.append(wrapper, remove);
    box.append(li);
    update();
  }
  form.addEventListener('change', update);
  inputForm.addEventListener('submit', event => {
    event.preventDefault();
    try {
      append(field.value);
      field.value = '';
      feedback.textContent = '';
    } catch {
      feedback.textContent = box.dataset.error;
    }
    field.focus();
  });
  form.querySelector('#print-checklist').addEventListener('click', printList);
  if (new URLSearchParams(location.search).get('example') === '1') {
    append(box.dataset.example);
  }
  add.disabled = false;
  update();
}
