/**
 * Rockets Auto Electrics — questionnaire logic
 * - Multi-section navigation
 * - Autosave to localStorage (so Rod can close the tab and come back)
 * - Submit to Formspree (endpoint configured in <form action>)
 */

const STORAGE_KEY = 'rockets-questionnaire-v1';

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('questionnaire-form');
  if (!form) return;

  const sections = Array.from(document.querySelectorAll('.q-section'));
  const progressFill = document.getElementById('progress-fill');
  const progressLabel = document.getElementById('progress-label');
  const prevBtn = document.getElementById('prev-btn');
  const nextBtn = document.getElementById('next-btn');
  const submitBtn = document.getElementById('submit-btn');
  const autosaveLabel = document.getElementById('autosave-label');
  const successScreen = document.getElementById('success-screen');
  const formWrap = document.getElementById('form-wrap');

  let current = 0;
  const total = sections.length;

  function showSection(i) {
    sections.forEach((s, idx) => s.classList.toggle('active', idx === i));
    const pct = ((i + 1) / total) * 100;
    progressFill.style.width = pct + '%';
    progressLabel.textContent = `Section ${i + 1} of ${total}`;
    prevBtn.disabled = i === 0;
    nextBtn.style.display = (i === total - 1) ? 'none' : 'inline-flex';
    submitBtn.style.display = (i === total - 1) ? 'inline-flex' : 'none';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  prevBtn.addEventListener('click', () => {
    if (current > 0) { current--; showSection(current); }
  });
  nextBtn.addEventListener('click', () => {
    if (current < total - 1) { current++; showSection(current); }
  });

  // ---------- Autosave to localStorage ----------
  function saveState() {
    const data = new FormData(form);
    const obj = {};
    for (const [k, v] of data.entries()) {
      if (obj[k] !== undefined) {
        obj[k] = Array.isArray(obj[k]) ? [...obj[k], v] : [obj[k], v];
      } else {
        obj[k] = v;
      }
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ data: obj, section: current, when: Date.now() }));
      autosaveLabel.classList.add('saved');
      autosaveLabel.textContent = 'Saved locally';
      setTimeout(() => autosaveLabel.classList.remove('saved'), 1500);
    } catch (e) { /* storage full or disabled — ignore */ }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const { data, section } = JSON.parse(raw);
      Object.keys(data || {}).forEach(name => {
        const val = data[name];
        const fields = form.querySelectorAll(`[name="${CSS.escape(name)}"]`);
        fields.forEach(f => {
          if (f.type === 'checkbox' || f.type === 'radio') {
            const values = Array.isArray(val) ? val : [val];
            f.checked = values.includes(f.value);
          } else {
            f.value = val;
          }
        });
      });
      if (typeof section === 'number') {
        current = Math.min(Math.max(section, 0), total - 1);
      }
    } catch (e) { /* ignore */ }
  }

  form.addEventListener('input', () => saveState());
  form.addEventListener('change', () => saveState());

  // ---------- Submit handler ----------
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';

    const formData = new FormData(form);

    try {
      const res = await fetch(form.action, {
        method: 'POST',
        body: formData,
        headers: { 'Accept': 'application/json' }
      });

      if (res.ok) {
        formWrap.style.display = 'none';
        successScreen.style.display = 'block';
        localStorage.removeItem(STORAGE_KEY);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || 'Submission failed');
      }
    } catch (err) {
      alert("Couldn't send the form — " + err.message + "\n\nYour answers are still saved. Please try again, or email them through to rhys@transportme.com.au");
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send to the web team →';
    }
  });

  // Init
  loadState();
  showSection(current);
});
