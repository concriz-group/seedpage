// Browser script for the code component, published as its own hashed file.
// Adds a button that copies the code; without a clipboard (or without scripts) there is none.
(function (enhance) {
  if (typeof module === 'object' && module.exports) module.exports = enhance;
  else document.querySelectorAll('[data-code]').forEach(function (root) { enhance(root, document, window); });
})(function enhance(root, doc, win) {
  var clipboard = win.navigator && win.navigator.clipboard;
  if (!clipboard) return;
  var label = root.getAttribute('data-copy');
  var button = doc.createElement('button');
  button.setAttribute('class', 'code__copy');
  button.setAttribute('type', 'button');
  button.textContent = label;
  button.addEventListener('click', function () {
    return clipboard.writeText(root.querySelector('code').textContent).then(function () {
      button.textContent = root.getAttribute('data-copied');
      win.setTimeout(function () { button.textContent = label; }, 2000);
    });
  });
  root.appendChild(button);
});
