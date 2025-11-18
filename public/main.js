document.addEventListener('DOMContentLoaded', () => {
  // Sistema de notificaciones realista
  const notifications = [
    { 
      title: 'Horarios especiales', 
      text: 'Consultas disponibles sábados de 8am-12am en Pediatría y Cardiología'
    },
    { 
      title: 'Protocolo COVID-19', 
      text: 'Uso de tapabocas recomendado para pacientes con síntomas respiratorios' 
    },
    { 
      title: 'Laboratorio clínico', 
      text: 'Toma de muestras sin cita previa de lunes a viernes 6am-10am' 
    }
  ];
  
  let currentNotif = 0;
  function showNextNotification() {
    if (notifications.length > 0) {
      showToast(notifications[currentNotif].title, notifications[currentNotif].text);
      currentNotif = (currentNotif + 1) % notifications.length;
    }
  }
  
  // Mostrar primera notificación después de 2s
  setTimeout(showNextNotification, 2000);
  // Rotar notificaciones cada 15s
  setInterval(showNextNotification, 15000);

  // Tarjetas de servicios mejoradas
  document.querySelectorAll('.service-card').forEach(card => {
    const title = card.querySelector('.service-title');
    const arrow = card.querySelector('.service-arrow');
    
    // Verificar si el usuario está logueado para ciertas funciones
    card.addEventListener('click', () => {
      const target = card.dataset.target;
      const requiresAuth = ['citas_pendientes.html'].includes(target);
      
      if (requiresAuth && !localStorage.getItem('usuario')) {
        showToast('Acceso restringido', 'Debes iniciar sesión para ver tus citas');
        setTimeout(() => window.location.href = 'login.html', 1500);
        return;
      }
      
      if (target) {
        card.style.transform = 'scale(0.98)';
        setTimeout(() => {
          card.style.transform = '';
          window.location.href = target;
        }, 150);
      }
    });

    // Efectos visuales
    card.addEventListener('mouseenter', () => {
      arrow.style.transform = 'translateX(10px)';
      title.style.transform = 'scale(1.02)';
    });
    
    card.addEventListener('mouseleave', () => {
      arrow.style.transform = '';
      title.style.transform = '';
    });

    // Accesibilidad
    card.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') card.click();
    });
  });

  // Modal de pago mejorado
  const btnPago = document.getElementById('btnPago');
  if (btnPago) {
    btnPago.addEventListener('click', (e) => {
      e.preventDefault();
      const modalEl = document.getElementById('modalPago');
      if (!modalEl) {
        showToast('Pago', 'Sistema de pagos en mantenimiento');
        return;
      }

      const modal = new bootstrap.Modal(modalEl);
      modal.show();

      // Gestión del modal de pago
      setupPaymentModal(modalEl);
    });
  }

  // Configuración del modal de pago
  function setupPaymentModal(modalEl) {
    const formPago = document.getElementById('formPago');
    const pseInfo = document.getElementById('pseInfo');
    const btnTarjeta = document.getElementById('btnPagoTarjeta');
    const btnPSE = document.getElementById('btnPagoPSE');

    if (btnTarjeta && btnPSE) {
      btnTarjeta.addEventListener('click', () => {
        formPago.style.display = 'block';
        pseInfo.style.display = 'none';
        btnTarjeta.classList.add('btn-primary');
        btnTarjeta.classList.remove('btn-outline-primary');
        btnPSE.classList.add('btn-outline-secondary');
        btnPSE.classList.remove('btn-secondary');
      });

      btnPSE.addEventListener('click', () => {
        formPago.style.display = 'none';
        pseInfo.style.display = 'block';
        btnPSE.classList.add('btn-secondary');
        btnPSE.classList.remove('btn-outline-secondary');
        btnTarjeta.classList.add('btn-outline-primary');
        btnTarjeta.classList.remove('btn-primary');
      });
    }

    // Formateo de campos de tarjeta
    const numeroTarjeta = document.getElementById('numeroTarjeta');
    if (numeroTarjeta) {
      numeroTarjeta.addEventListener('input', (e) => {
        let value = e.target.value.replace(/\D/g, '');
        value = value.substring(0, 16);
        value = value.replace(/(\d{4})/g, '$1 ').trim();
        e.target.value = value;
      });
    }

    const vencimiento = document.getElementById('vencimiento');
    if (vencimiento) {
      vencimiento.addEventListener('input', (e) => {
        let value = e.target.value.replace(/\D/g, '');
        if (value.length > 2) {
          value = value.substring(0, 2) + '/' + value.substring(2, 4);
        }
        e.target.value = value;
      });
    }

    const cvc = document.getElementById('cvc');
    if (cvc) {
      cvc.addEventListener('input', (e) => {
        e.target.value = e.target.value.replace(/\D/g, '').substring(0, 3);
      });
    }
  }

  // Enlaces sociales mejorados
  document.querySelectorAll('.social-link').forEach(a => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const url = a.dataset.url;
      const icon = a.querySelector('i');
      
      if (url) {
        if (icon) {
          icon.style.transform = 'scale(0.8)';
          setTimeout(() => icon.style.transform = '', 200);
        }
        window.open(url, '_blank', 'noopener');
      } else {
        showToast('Red social', 'Enlace temporalmente no disponible');
      }
    });

    // Efecto hover
    a.addEventListener('mouseenter', () => {
      const icon = a.querySelector('i');
      if (icon) icon.style.transform = 'scale(1.2)';
    });
    
    a.addEventListener('mouseleave', () => {
      const icon = a.querySelector('i');
      if (icon) icon.style.transform = '';
    });
  });

  // Sistema de toast mejorado
  function showToast(title, text, type = 'info') {
    const id = 'toast-container';
    let container = document.getElementById(id);
    if (!container) {
      container = document.createElement('div');
      container.id = id;
      container.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        z-index: 9999;
      `;
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    const bgColor = type === 'error' ? '#dc3545' : 
                   type === 'success' ? '#198754' : 
                   'rgba(0,0,0,0.85)';
    
    toast.style.cssText = `
      background: ${bgColor};
      color: #fff;
      padding: 12px 20px;
      border-radius: 8px;
      margin-top: 10px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      transform: translateX(120%);
      transition: transform 0.3s ease-out;
      max-width: 320px;
    `;
    
    toast.innerHTML = `
      <div style="font-weight:600;margin-bottom:4px">${title}</div>
      <div style="font-size:0.9em;opacity:0.9">${text}</div>
    `;

    container.appendChild(toast);
    
    requestAnimationFrame(() => {
      toast.style.transform = 'translateX(0)';
    });

    setTimeout(() => {
      toast.style.transform = 'translateX(120%)';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }
});