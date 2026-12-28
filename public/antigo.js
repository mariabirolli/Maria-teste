// Escrito em JavaScript bem antigo de propósito: é o que roda em qualquer celular
// e completa o que falta nos navegadores velhos.
(function () {
  var raiz = document.documentElement;
  if (!window.HTMLDialogElement) raiz.className += ' sem-dialogo';
  document.addEventListener('DOMContentLoaded', function () {
    var t = document.createElement('div');
    t.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
    t.appendChild(document.createElement('div')); t.appendChild(document.createElement('div'));
    document.body.appendChild(t);
    if (t.scrollHeight !== 1) raiz.className += ' sem-gap';
    document.body.removeChild(t);
    if (!window.HTMLDialogElement) {
      var d = document.getElementsByTagName('dialog');
      for (var i = 0; i < d.length; i++) {
        d[i].showModal = function () { this.setAttribute('open', ''); };
        d[i].close = function () { this.removeAttribute('open'); };
      }
    }
  });
  window.addEventListener('load', function () {
    setTimeout(function () {
      var a = document.getElementById('abrindo');
      if (a && !window.desafogaAbriu) a.innerHTML = 'Este navegador é antigo demais. Atualize-o ou instale o Google Chrome ou o Firefox na loja de aplicativos do celular e abra este endereço de novo.';
    }, 3000);
  });
})();
