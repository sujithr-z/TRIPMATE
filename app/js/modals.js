window.Tripmate = window.Tripmate || {};

(() => {
  const { $, data, timers } = Tripmate;

  function openModal(html) {
    $('#sheet').innerHTML = `<button class="x" aria-label="Close">✕</button>` + html;
    $('#modal').classList.add('on');
    Tripmate.nav.depth(true);
    $('#sheet .x').onclick = closeModal;
  }

  function closeModal() {
    $('#modal').classList.remove('on');
    Tripmate.nav.depth(false);
    clearInterval(timers.slide);
  }

  function openPage(html) {
    $('#pgBody').innerHTML = html;
    $('#page').scrollTop = 0;
    $('#page').classList.add('on');
    Tripmate.nav.depth(true);
  }

  function closePage() {
    $('#page').classList.remove('on');
    Tripmate.nav.depth(false);
    clearInterval(timers.slide);
  }

  function openFriends() {
    openModal(`
      <h2>Friends</h2>
      <div class="list">${data.friends.map((f) => `<div>${f}<span>✓ invited</span></div>`).join('')}</div>
      <form class="mini" id="ff">
        <input placeholder="Friend’s name" aria-label="Friend’s name">
        <button>Add</button>
      </form>
    `);

    $('#ff').onsubmit = (e) => {
      e.preventDefault();
      const val = e.target.firstElementChild.value.trim();
      if (val) {
        data.friends.push(val);
        openFriends();
      }
    };
  }

  function openGallery() {
    const colors = ['#f6d38b', '#9bd9a8', '#a7d8f0'];
    openModal(`
      <h2>Our media gallery</h2>
      <div class="gal">
        ${data.gallery
          .map(
            (g, i) =>
              `<div style="background:linear-gradient(135deg,var(--mint),${colors[i % 3]})">${g}</div>`
          )
          .join('')}
      </div>
      <p>Photos from your trips will collect here.</p>
    `);
  }

  function openExpenses() {
    const total = data.expenses.reduce((sum, item) => sum + item[1], 0);
    openModal(`
      <h2>Expenses</h2>
      <div class="list">
        ${data.expenses
          .map((e) => `<div>${e[0]}<span>₹${e[1].toLocaleString('en-IN')}</span></div>`)
          .join('')}
        <div><b>Total</b><b>₹${total.toLocaleString('en-IN')}</b></div>
      </div>
      <form class="mini" id="ef">
        <input placeholder="What for?" aria-label="Expense name">
        <input placeholder="₹" inputmode="numeric" aria-label="Amount" style="max-width:90px">
        <button>Add</button>
      </form>
    `);

    $('#ef').onsubmit = (e) => {
      e.preventDefault();
      const [nameInput, amountInput] = e.target.querySelectorAll('input');
      if (nameInput.value && +amountInput.value) {
        data.expenses.push([nameInput.value, +amountInput.value]);
        openExpenses();
      }
    };
  }

  function openMenu() {
    Tripmate.hero.react('menu', 'What shall we look at?');
    openModal(`
      <h2>Menu</h2>
      <button class="menuItem" data-m="f">👥 Add friends</button>
      <button class="menuItem" data-m="g">🖼️ Our media gallery</button>
      <button class="menuItem" data-m="e">💸 Expenses</button>
    `);

    const handlers = { f: openFriends, g: openGallery, e: openExpenses };
    document.querySelectorAll('.menuItem').forEach((btn) => {
      btn.onclick = () => handlers[btn.dataset.m]();
    });
  }

  function initModals() {
    $('#menuBtn').onclick = openMenu;
    $('#pgBack').onclick = closePage;
    $('#modal').onclick = (e) => {
      if (e.target.id === 'modal') closeModal();
    };
  }

  Tripmate.modals = {
    openModal,
    closeModal,
    openPage,
    closePage,
    initModals,
  };
})();
