// ── Login ────────────────────────────────────────────────────────────
document.getElementById('loginForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  const correo   = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value.trim();

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ correo, password })
    });

    const data = await res.json();

    if (res.ok && data.usuario) {
      localStorage.setItem('usuario_id', data.usuario.id || data.usuario.id_usuario);
      localStorage.setItem('rol_usuario', data.usuario.rol);
      localStorage.setItem('nombre', data.usuario.nombre);

      switch (data.usuario.rol) {
        case 'Maestro':
          window.location.href = '/index.html';
          break;
        case 'Colaborador':
          window.location.href = '/colaborador.html';
          break;
        default:
          alert('Rol no reconocido. Contacta al administrador.');
          window.location.href = '/login.html';
      }
    } else {
      alert(data.mensaje || 'Correo o contraseña incorrectos');
    }
  } catch (err) {
    console.error('Error en login.js:', err);
    alert('No se pudo conectar al servidor');
  }
});

// ── Service Worker ───────────────────────────────────────────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js')
      .then(reg => console.log('✅ Service Worker registrado', reg))
      .catch(err => console.error('❌ Error al registrar SW:', err));
  });
}

// ── Instalar PWA ─────────────────────────────────────────────────────
var deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  const installBtn = document.getElementById('installBtn');
  if (installBtn) installBtn.style.display = 'block';
});

const installBtn = document.getElementById('installBtn');
if (installBtn) {
  installBtn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    console.log(outcome === 'accepted' ? 'Usuario aceptó instalar la app' : 'Usuario rechazó la instalación');
    deferredPrompt = null;
    installBtn.style.display = 'none';
  });
}