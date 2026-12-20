/* Trafinoil Worklog UI — Vue 3 + Ant Design Vue (linked from CDN, no build step). Czech + English, light + dark. */
(() => {
  'use strict';
  const { createApp, ref, reactive, computed, watch, onMounted } = Vue;
  const { message, Modal } = antd;

  // ── dayjs setup ────────────────────────────────────────────────────────────
  ['customParseFormat', 'weekday', 'localeData', 'weekOfYear', 'weekYear', 'advancedFormat', 'quarterOfYear'].forEach((p) => {
    const plugin = window['dayjs_plugin_' + p];
    if (plugin) dayjs.extend(plugin);
  });

  // ── i18n ───────────────────────────────────────────────────────────────────
  // Czech strings are the keys; English is looked up in EN. {x} placeholders are replaced from vars.
  const EN = {
    // shell / navigation
    'Přehled': 'Overview', 'Záznamy': 'Entries', 'Nový záznam': 'New entry', 'Rozbalit menu': 'Expand menu', 'Sbalit menu': 'Collapse menu',
    'Administrátor': 'Administrator', 'Člen týmu s náklady': 'Team member with costs', 'Člen týmu': 'Team member', 'Změnit heslo': 'Change password', 'Odhlásit se': 'Sign out',
    'Tmavý režim': 'Dark mode', 'Světlý režim': 'Light mode',
    // users page
    'Trackery': 'Trackers', 'Nový tracker': 'New tracker', 'Upravit tracker': 'Edit tracker', 'Název': 'Name', 'Typ': 'Type', 'Základní URL': 'Base URL', 'Šablona odkazu': 'Link template',
    'Výchozí': 'Default', 'Nastavit jako výchozí': 'Make default', 'Tracker uložen': 'Tracker saved', 'Výchozí tracker nastaven': 'Default tracker set',
    'Nové úkoly se zakládají ve výchozím trackeru a odkazy vedou do něj. Přepnutí se týká všech uživatelů.': 'New issues are created in the default tracker and links point to it. Switching affects all users.',
    'Šablona odkazu: {base} = základní URL, {key} = klíč úkolu. Prázdná = {base}/browse/{key}.': 'Link template: {base} = base URL, {key} = issue key. Empty = {base}/browse/{key}.',
    'Přepnout výchozí tracker?': 'Switch the default tracker?', 'Přesunout i stávající úkoly (klíče jsou ve všech trackerech stejné; záznamy duplicit se sloučí)': 'Also move existing issues (keys are the same in all trackers; worklogs of duplicates are merged)',
    'Přesunuto úkolů': 'Issues moved', 'sloučeno': 'merged', 'Název je povinný.': 'Name is required.',
    'Uživatelé': 'Users', 'Nový uživatel': 'New user', 'Upravit uživatele': 'Edit user', 'Přihlašovací jméno': 'Login', 'Jméno': 'Name', 'Role': 'Role',
    'Aktivní': 'Active', 'Neaktivní': 'Inactive', 'Heslo (min. 8 znaků)': 'Password (min. 8 characters)',
    'Nové heslo (nechte prázdné, pokud se nemění)': 'New password (leave empty to keep it)',
    'Člen týmu: jen vlastní záznamy a hodiny. Člen týmu s náklady: navíc náklady vlastních hodin. Administrátor: všichni a všechny ceny.': 'Team member: own entries and hours only. Team member with costs: also the cost of their own hours. Administrator: everyone and all prices.',
    'Uživatel uložen': 'User saved', 'Uživatel vytvořen': 'User created', 'Uživatel smazán': 'User deleted', 'Smazat uživatele?': 'Delete user?',
    'Změny role a deaktivace odhlásí uživatele po vypršení přístupového tokenu (do hodiny).': 'A role change or deactivation signs the user out once the access token expires (within an hour).',
    'Vyplňte přihlašovací jméno a heslo (min. 8 znaků).': 'Enter a login and a password (min. 8 characters).', 'Heslo musí mít alespoň 8 znaků.': 'The password must have at least 8 characters.',
    'Uživatel má záznamy, nelze ho smazat. Deaktivujte ho.': 'The user has entries and cannot be deleted. Deactivate them instead.',
    'Vy': 'You',
    // login
    'Přihlášení': 'Sign in', 'Pokračujte do aplikace Worklog': 'Continue to the Worklog app', 'Přihlašovací jméno': 'Login name', 'Heslo': 'Password',
    'Přihlásit se': 'Sign in', 'Nesprávné jméno nebo heslo.': 'Wrong name or password.',
    // dashboard
    'Aktuální týden': 'Current week', 'Aktuální měsíc': 'Current month', 'Předchozí měsíc': 'Previous month',
    '3 měsíce': '3 months', '6 měsíců': '6 months', '12 měsíců': '12 months', 'Celý tým': 'Whole team',
    'aktuální týden': 'current week', 'aktuální měsíc': 'current month', 'předchozí měsíc': 'previous month',
    'za 3 měsíce': 'last 3 months', 'za 6 měsíců': 'last 6 months', 'za 12 měsíců': 'last 12 months',
    'Odpracováno': 'Hours worked', 'celý tým': 'whole team', 'moje záznamy': 'my entries', 'Záznamů': 'Entries',
    'Průměr za pracovní den': 'Average per working day', 'Průměr za měsíc': 'Average per month', 'člen': 'member',
    'Aktivních členů': 'Active members', 'průměr {a} / člen': 'average {a} / member', 'Nejvíc času': 'Most time',
    'Hodiny po dnech podle projektu': 'Hours per day by project', 'Hodiny po měsících podle projektu': 'Hours per month by project',
    'V tomto období nejsou žádné záznamy': 'No entries in this period', 'Podle členů týmu': 'By team member', 'Zobrazit {name}': 'Show {name}',
    'Nejvíc hodin podle úkolů': 'Most hours by issue', 'Žádné úkoly': 'No issues',
    'Členové': 'Members', 'Projekty': 'Projects', '× dny': '× days', '× měsíce': '× months', '(hodiny)': '(hours)',
    'Člen': 'Member', 'Projekt': 'Project', 'Celkem': 'Total', 'Úkol': 'Issue',
    // entries grid
    'Export CSV': 'Export CSV', 'Sumář': 'Summary', 'Úkolů:': 'Issues:', 'Celkem (h)': 'Total (h)', 'Všichni členové': 'All members', 'Hledat v úkolu a popisu': 'Search issue and description',
    'Záznamů:': 'Entries:', 'Celkem:': 'Total:', 'Datum a čas': 'Date and time', 'Délka': 'Duration', 'Popis': 'Description',
    'Upravit': 'Edit', 'Smazat': 'Delete', '{n} záznamů': '{n} entries',
    'Tento měsíc': 'This month', 'Minulý měsíc': 'Last month', 'Posledních 30 dní': 'Last 30 days', 'Posledních 6 měsíců': 'Last 6 months',
    'Smazat záznam?': 'Delete entry?', 'Zrušit': 'Cancel', 'Záznam smazán': 'Entry deleted',
    'Datum': 'Date', 'Čas': 'Time', 'Hodiny': 'Hours', 'Odkaz': 'Link',
    // entry dialog
    'Klikněte pro úpravu': 'Click to edit', 'Datum zadejte jako DD.MM.RRRR HH:mm.': 'Enter the date as DD.MM.YYYY HH:mm.',
    'Rychlý zápis: 1,5h APS-2236  ·  20.4.2027 30m APS-654  ·  19.4.2027 1d APS-555 školení': 'Quick entry: 1.5h APS-2236  ·  20.4.2027 30m APS-654  ·  19.4.2027 1d APS-555 training',
    'Neplatné datum.': 'Invalid date.', 'chybí délka (např. 1,5h, 30m, 1d)': 'duration missing (e.g. 1.5h, 30m, 1d)', 'bez úkolu': 'no issue', 'dnes': 'today',
    'Datum je volitelné (bez něj dnes), délka např. 30m, 1,5h, 1h30m, 1d (= 8 h), pak klíč úkolu a případný popis.': 'Date is optional (defaults to today); duration like 30m, 1.5h, 1h30m, 1d (= 8 h), then the issue key and an optional description.',
    'Záznam nemůže být delší než 24 hodin.': 'An entry cannot be longer than 24 hours.',
    'Upravit záznam': 'Edit entry', 'Uložit': 'Save', 'Úkol (např. APS-2232)': 'Issue (e.g. APS-2232)',
    'Klíč úkolu, nebo nechte prázdné': 'Issue key, or leave empty', 'Neznámý klíč se založí automaticky.': 'An unknown key is created automatically.',
    'Bez projektu': 'No project', 'např. 1h 30m, 45m, 1:30': 'e.g. 1h 30m, 45m, 1:30',
    'Zadejte platnou délku, např. 1h 30m.': 'Enter a valid duration, e.g. 1h 30m.', 'Zadejte datum a čas.': 'Enter a date and time.',
    'Klíč úkolu musí mít tvar např. APS-2232.': 'The issue key must look like APS-2232.', 'Záznam uložen': 'Entry saved', 'Záznam přidán': 'Entry added',
    // password dialog
    'Změna hesla': 'Change password', 'Současné heslo': 'Current password', 'Nové heslo (min. 8 znaků)': 'New password (min. 8 characters)',
    'Heslo musí mít alespoň 8 znaků.': 'The password must have at least 8 characters.', 'Nové heslo znovu': 'Repeat new password',
    'Hesla se neshodují.': 'Passwords do not match.', 'Vyplňte současné i nové heslo.': 'Fill in the current and the new password.',
    'Nové heslo musí mít alespoň 8 znaků.': 'The new password must have at least 8 characters.', 'Nová hesla se neshodují.': 'The new passwords do not match.',
    'Nové heslo musí být jiné než současné.': 'The new password must differ from the current one.',
    'Současné heslo není správné.': 'The current password is incorrect.', 'Heslo bylo změněno': 'Password changed',
    // reminder about missing entries
    'Upozornění e-mailem': 'E-mail reminder', 'Upozornění na chybějící záznamy': 'Reminder about missing entries',
    'Pokud za pracovní den (po–pá) v posledním týdnu nemáte žádný záznam, pošleme vám jednou týdně připomínku. Zadejte e-mailovou adresu; prázdná adresa = upozornění vypnuto.': 'If you have no entry for a workday (Mon–Fri) in the last week, we send you a reminder at most once a week. Enter an e-mail address; empty = reminder off.',
    'E-mailová adresa': 'E-mail address', 'Upozornění uloženo': 'Reminder saved', 'Upozornění vypnuto': 'Reminder turned off', 'Neplatná e-mailová adresa.': 'Invalid e-mail address.', 'Uložit': 'Save',
    // rates + costs
    'Sazby': 'Rates', 'Hodinové sazby': 'Hourly rates', 'Aktuální sazby': 'Current rates', 'Historie sazeb': 'Rate history',
    'Sazba platí pro záznamy od zvoleného data. Kdo nemá vlastní sazbu, počítá se s výchozí sazbou {rate}.': 'A rate applies to entries from the chosen date. Anyone without their own rate is costed at the default rate {rate}.',
    'Aktuální sazba': 'Current rate', 'Platná od': 'Valid from', 'výchozí': 'default', 'Nastavit sazbu': 'Set rate', 'Nastavit hodinovou sazbu': 'Set hourly rate',
    'Sazba (Kč/h)': 'Rate (CZK/h)', 'Platí od': 'Valid from', 'Sazba se použije pro záznamy od tohoto data, starší záznamy zůstanou na dřívější sazbě.': 'The rate is used for entries from this date; earlier entries keep their previous rate.',
    'Sazba uložena': 'Rate saved', 'Sazba smazána': 'Rate deleted', 'Smazat sazbu?': 'Delete rate?', 'Zadejte sazbu.': 'Enter a rate.',
    'Vlastní sazby zatím nelze ukládat: v databázi chybí tabulka user_rates. Spusťte migraci database/migrations/2026-11-user-rates.sql.': 'Individual rates cannot be saved yet: the user_rates table is missing in the database. Run the migration database/migrations/2026-11-user-rates.sql.',
    'Hodiny po měsících podle vývojáře': 'Hours per month by developer', 'Hodiny po dnech podle vývojáře': 'Hours per day by developer',
    'Náklady po měsících podle vývojáře': 'Costs per month by developer', 'Náklady po dnech podle vývojáře': 'Costs per day by developer',
    'neaktivní': 'inactive', 'Vývojář': 'Developer', 'Sazba': 'Rate', 'Náklady': 'Costs', 'Hodiny': 'Hours', 'Zobrazit': 'Show', 'průměrná sazba {rate}': 'average rate {rate}',
    'Náklady po dnech podle projektu': 'Costs per day by project', 'Náklady po měsících podle projektu': 'Costs per month by project',
    'Nejvíc nákladů podle úkolů': 'Highest costs by issue', '(náklady)': '(costs)', 'Průměr za pracovní den (náklady)': 'Average per working day (costs)', 'Průměr za měsíc (náklady)': 'Average per month (costs)',
    'Individuální sazby nejsou k dispozici (chybí migrace), počítá se s výchozí sazbou.': 'Individual rates are not available (migration missing); the default rate is used.',
    // docs
    'Kopírovat': 'Copy', 'Zkopírováno': 'Copied',
    // misc
    'Chyba': 'Error', 'Server vrátil neplatnou odpověď.': 'The server returned an invalid response.', 'Přihlaste se prosím znovu.': 'Please sign in again.',
  };
  const lang = ref(localStorage.getItem('wl_lang') === 'en' ? 'en' : 'cs');
  const t = (s, vars) => {
    let r = lang.value === 'en' && EN[s] !== undefined ? EN[s] : s;
    if (vars) Object.keys(vars).forEach((k) => { r = r.split('{' + k + '}').join(vars[k]); });
    return r;
  };
  const applyLang = (l) => { dayjs.locale(l === 'en' ? 'en' : 'cs'); document.documentElement.lang = l; };
  applyLang(lang.value);
  const setLang = (l) => { lang.value = l; localStorage.setItem('wl_lang', l); applyLang(l); };
  const toggleLang = () => setLang(lang.value === 'cs' ? 'en' : 'cs');

  // ── theme ──────────────────────────────────────────────────────────────────
  // Light theme only (dark mode disabled).
  const theme = ref('light');

  // Czech texts for Ant Design components (the CDN build ships no locale files); English is the library default.
  const csLocale = {
    locale: 'cs',
    Pagination: { items_per_page: '/ stránku', jump_to: 'Přejít na', jump_to_confirm: 'potvrdit', page: 'Strana', prev_page: 'Předchozí strana', next_page: 'Další strana',
      prev_5: 'Předchozích 5 stran', next_5: 'Dalších 5 stran', prev_3: 'Předchozí 3 strany', next_3: 'Další 3 strany' },
    DatePicker: { lang: { locale: 'cs_CZ', placeholder: 'Vyberte datum', yearPlaceholder: 'Vyberte rok', quarterPlaceholder: 'Vyberte čtvrtletí', monthPlaceholder: 'Vyberte měsíc',
      weekPlaceholder: 'Vyberte týden', rangePlaceholder: ['Od', 'Do'], rangeYearPlaceholder: ['Od roku', 'Do roku'], rangeMonthPlaceholder: ['Od měsíce', 'Do měsíce'],
      rangeWeekPlaceholder: ['Od týdne', 'Do týdne'], today: 'Dnes', now: 'Nyní', backToToday: 'Zpět na dnes', ok: 'OK', clear: 'Smazat', month: 'Měsíc', year: 'Rok',
      timeSelect: 'Vybrat čas', dateSelect: 'Vybrat datum', monthSelect: 'Vyberte měsíc', yearSelect: 'Vyberte rok', decadeSelect: 'Vyberte dekádu', yearFormat: 'YYYY',
      dateFormat: 'D.M.YYYY', dayFormat: 'D', dateTimeFormat: 'D.M.YYYY HH:mm:ss', monthBeforeYear: true, previousMonth: 'Předchozí měsíc', nextMonth: 'Další měsíc',
      previousYear: 'Předchozí rok', nextYear: 'Další rok', previousDecade: 'Předchozí dekáda', nextDecade: 'Další dekáda', previousCentury: 'Předchozí století', nextCentury: 'Další století' },
      timePickerLocale: { placeholder: 'Vyberte čas', rangePlaceholder: ['Od', 'Do'] } },
    TimePicker: { placeholder: 'Vyberte čas', rangePlaceholder: ['Od', 'Do'] },
    Table: { filterTitle: 'Filtr', filterConfirm: 'OK', filterReset: 'Obnovit', selectAll: 'Vybrat vše', selectInvert: 'Invertovat výběr', sortTitle: 'Řadit',
      expand: 'Rozbalit', collapse: 'Sbalit', triggerDesc: 'Řadit sestupně', triggerAsc: 'Řadit vzestupně', cancelSort: 'Zrušit řazení' },
    Modal: { okText: 'OK', cancelText: 'Zrušit', justOkText: 'OK' },
    Popconfirm: { okText: 'OK', cancelText: 'Zrušit' },
    Empty: { description: 'Žádná data' },
  };

  // ── helpers ────────────────────────────────────────────────────────────────
  const API = 'api.php';
  const COLORS = ['#1a73e8', '#34a853', '#fbbc04', '#ea4335', '#a142f4', '#00acc1', '#ff6d01', '#5f6368'];
  const nfCs = new Intl.NumberFormat('cs-CZ', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
  const nfEn = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
  const nfmt = (v) => (lang.value === 'en' ? nfEn : nfCs).format(v);
  const fmtH = (sec) => nfmt((sec || 0) / 3600) + ' h';
  const fmtH2 = (sec) => { const s = (sec / 3600).toFixed(2); return lang.value === 'en' ? s : s.replace('.', ','); };
  const nf0Cs = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 });
  const nf0En = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
  const nf2Cs = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 2 });
  const nf2En = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });
  const nf0 = (v) => (lang.value === 'en' ? nf0En : nf0Cs).format(v);
  const fmtMoney = (v) => (lang.value === 'en' ? 'CZK ' + nf0En.format(v || 0) : nf0Cs.format(v || 0) + ' Kč');
  const fmtRate = (v) => (lang.value === 'en' ? 'CZK ' + nf2En.format(v) + '/h' : nf2Cs.format(v) + ' Kč/h');
  const fmtDur = (sec) => {
    const m = Math.round(sec / 60), h = Math.floor(m / 60), mm = m % 60;
    return h ? (mm ? `${h} h ${mm} m` : `${h} h`) : `${mm} m`;
  };
  const fmtDate = (s) => `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}`;
  const fmtDateTime = (s) => `${fmtDate(s)} ${s.slice(11, 16)}`;
  const monthLabel = (ym) => {
    const m = dayjs(ym + '-01').format('MMM');
    return m.charAt(0).toUpperCase() + m.slice(1);
  };
  const initials = (name) => (name || '?').split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();

  /** "1h 30m", "90m", "1.5h", "1:30", "2" (hours) → seconds, or null when unparsable. */
  function parseDur(input) {
    const s = String(input || '').trim().toLowerCase().replace(',', '.');
    if (!s) return null;
    let m;
    if ((m = s.match(/^(\d+):(\d{1,2})$/))) return +m[1] * 3600 + +m[2] * 60;
    if (/^\d+(\.\d+)?$/.test(s)) return Math.round(parseFloat(s) * 3600);
    const re = /^(?:(\d+(?:\.\d+)?)\s*h)?\s*(?:(\d+)\s*m(?:in)?)?$/;
    if ((m = s.match(re)) && (m[1] || m[2])) return Math.round((m[1] ? parseFloat(m[1]) * 3600 : 0) + (m[2] ? +m[2] * 60 : 0));
    return null;
  }

  // ── auth + API ─────────────────────────────────────────────────────────────
  const tokens = {
    get() { try { return JSON.parse(localStorage.getItem('wl_auth') || 'null'); } catch { return null; } },
    set(v) { v ? localStorage.setItem('wl_auth', JSON.stringify(v)) : localStorage.removeItem('wl_auth'); },
  };
  function decodeJwt(tok) {
    try {
      const p = tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(decodeURIComponent(escape(atob(p + '='.repeat((4 - (p.length % 4)) % 4)))));
    } catch { return null; }
  }
  const auth = reactive({ user: null });
  function loadUser() {
    const tk = tokens.get();
    const c = tk && decodeJwt(tk.access);
    auth.user = c ? { id: Number(c.sub), name: c.name || c.email, login: c.email, role: c.role } : null;
  }
  const isAdmin = () => auth.user && auth.user.role === 'admin';
  // costs: admin sees everyone's, role user_costs only their own; role user sees hours only
  const canSeeCosts = () => !!auth.user && (auth.user.role === 'admin' || auth.user.role === 'user_costs');

  class ApiError extends Error {
    constructor(err) { super(err.message || t('Chyba')); this.code = err.code; this.hint = err.hint; }
  }
  async function http(url, opts = {}) {
    const tk = tokens.get();
    const res = await fetch(url, {
      ...opts,
      headers: { 'Content-Type': 'application/json', ...(tk ? { Authorization: 'Bearer ' + tk.access } : {}) },
    });
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { throw new ApiError({ code: 'BAD_RESPONSE', message: t('Server vrátil neplatnou odpověď.') }); }
    if (data && data.error) throw new ApiError(data.error);
    return data;
  }
  let refreshing = null;
  async function refreshTokens() {
    const tk = tokens.get();
    if (!tk || !tk.refresh) throw new ApiError({ code: 'AUTH_REQUIRED', message: t('Přihlaste se prosím znovu.') });
    refreshing = refreshing || http(API, { method: 'POST', body: JSON.stringify({ op: 'auth.refresh', payload: { refresh_token: tk.refresh } }) })
      .then((r) => { tokens.set({ access: r.access_token, refresh: r.refresh_token }); loadUser(); })
      .finally(() => { refreshing = null; });
    return refreshing;
  }
  async function authed(fn) {
    try { return await fn(); } catch (e) {
      if (e instanceof ApiError && (e.code === 'AUTH_INVALID' || e.code === 'AUTH_REQUIRED')) {
        try { await refreshTokens(); return await fn(); } catch (e2) { logout(false); throw e2; }
      }
      throw e;
    }
  }
  const post = (payload) => authed(() => http(API, { method: 'POST', body: JSON.stringify(payload) }));
  const getMask = async (name, params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return (await authed(() => http(`${API}/_/${name}${qs ? '?' + qs : ''}`))).value;
  };
  const getTable = async (path) => (await authed(() => http(`${API}/${path}`))).value;
  const mutate = (mutations) => post({ op: 'mutation', payload: { mutations } });

  async function login(user, password) {
    const r = await http(API, { method: 'POST', body: JSON.stringify({ op: 'auth.token', payload: { email: user, password } }) });
    tokens.set({ access: r.access_token, refresh: r.refresh_token });
    loadUser();
  }
  function logout(callApi = true) {
    const tk = tokens.get();
    if (callApi && tk && tk.refresh) http(API, { method: 'POST', body: JSON.stringify({ op: 'auth.logout', payload: { refresh_token: tk.refresh } }) }).catch(() => {});
    tokens.set(null);
    auth.user = null;
    location.hash = '#/login';
  }
  const errText = (e) => (e && e.hint ? `${e.message} ${e.hint}` : (e && e.message) || t('Chyba'));

  // ── shared state (lookups, ui) ─────────────────────────────────────────────
  const ui = reactive({ collapsed: localStorage.getItem('wl_sidebar') !== 'open', modal: { open: false, record: null }, prefill: null, rate: { open: false, record: null }, user: { open: false, record: null }, pwOpen: false, notifyOpen: false, version: 0 });
  const lookups = reactive({ issues: [], projects: [], users: [], rates: [], trackerId: null, loaded: false });
  async function loadLookups() {
    const [issues, projects, trackers] = await Promise.all([
      getMask('lookup.issues'), getTable('projects?$top=200'), getTable('issue_trackers?$top=50'),
    ]);
    lookups.issues = issues;
    lookups.projects = projects;
    const def = trackers.find((x) => Number(x.is_default)) || trackers.find((x) => x.type === 'jira') || trackers[0];
    lookups.trackerId = def ? def.id : null;
    if (isAdmin()) lookups.users = await getMask('lookup.users');
    lookups.loaded = true;
  }
  // Deep link: #/new?issue=APS-2716&dur=1h30m&description=text&date=2026-12-01 opens the new-entry dialog prefilled.
  // The query is parked in sessionStorage so it survives the login redirect.
  (() => {
    const m = location.hash.match(/^#\/new(?:\?(.*))?$/);
    if (m) sessionStorage.setItem('wl_new', m[1] || '');
  })();
  function consumeDeepLink() {
    const q = sessionStorage.getItem('wl_new');
    if (q === null) return;
    sessionStorage.removeItem('wl_new');
    const a = new URLSearchParams(q);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(a.get('date') || '') ? a.get('date') : null;
    ui.prefill = { issue: (a.get('issue') || '').trim().toUpperCase(), dur: (a.get('dur') || a.get('duration') || '').trim(),
                   description: (a.get('description') || '').slice(0, 1000), date };
    openModal();
  }
  const openModal = (record = null) => { ui.modal.record = record; ui.modal.open = true; };
  const openUser = (record = null) => { ui.user.record = record; ui.user.open = true; };
  const openRate = (record = null) => { ui.rate.record = record; ui.rate.open = true; };
  async function loadWorklogs(from, to) { return getMask('reports.worklogs', { from, to }); }

  /** Finds an issue by key, creating it (and linking the project by key prefix) when unknown. */
  async function ensureIssue(key) {
    let issue = lookups.issues.find((i) => i.issue === key);
    if (issue) return issue;
    const prefix = key.split('-')[0];
    const project = lookups.projects.find((p) => p.code === prefix);
    const res = await mutate([{ table: 'issues', action: 'insert', data: { tracker_id: lookups.trackerId, project_id: project ? project.id : null, external_key: key } }]);
    issue = { id: res.results[0].id, issue: key, project_id: project ? project.id : null };
    lookups.issues.unshift(issue);
    return issue;
  }

  /** Quick entry: "1,5h APS-2236", "20.4.2027 30m APS-654", "19.4.2027 1d APS-555 school". Any order; rest = description. */
  function parseQuick(text) {
    const out = { date: null, seconds: null, issue: null, description: '', wholeDay: false, error: null };
    const rest = [];
    for (const tok of String(text || '').trim().split(/\s+/).filter(Boolean)) {
      const low = tok.toLowerCase();
      let m;
      if (!out.date && /^(dnes|today)$/.test(low)) { out.date = dayjs().startOf('day'); continue; }
      if (!out.date && /^(včera|vcera|yesterday)$/.test(low)) { out.date = dayjs().subtract(1, 'day').startOf('day'); continue; }
      if (!out.date && (m = low.match(/^(\d{1,2})\.(\d{1,2})\.?(?:(\d{4}|\d{2}))?$/))) {
        const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : dayjs().year();
        const d = dayjs(new Date(y, +m[2] - 1, +m[1]));
        if (d.date() !== +m[1] || d.month() !== +m[2] - 1) { out.error = 'date'; return out; }
        out.date = d; continue;
      }
      if (!out.date && (m = low.match(/^(\d{4})-(\d{2})-(\d{2})$/))) {
        const d = dayjs(new Date(+m[1], +m[2] - 1, +m[3]));
        if (d.date() !== +m[3] || d.month() !== +m[2] - 1) { out.error = 'date'; return out; }
        out.date = d; continue;
      }
      if (out.seconds === null) {
        const n = low.replace(/,/g, '.');
        if ((m = n.match(/^(\d+):(\d{1,2})$/))) { out.seconds = +m[1] * 3600 + +m[2] * 60; continue; }
        if ((m = n.match(/^(?:(\d+(?:\.\d+)?)d)?(?:(\d+(?:\.\d+)?)h)?(?:(\d+)m(?:in)?)?$/)) && (m[1] || m[2] || m[3])) {
          out.seconds = Math.round((m[1] ? parseFloat(m[1]) * 8 * 3600 : 0) + (m[2] ? parseFloat(m[2]) * 3600 : 0) + (m[3] ? +m[3] * 60 : 0));
          out.wholeDay = !!m[1]; continue;
        }
      }
      if (!out.issue && /^[A-Za-z][A-Za-z0-9]*-\d+$/.test(tok)) { out.issue = tok.toUpperCase(); continue; }
      rest.push(tok);
    }
    out.description = rest.join(' ');
    return out;
  }

  // ── Brand (Trafinoil style: yellow emblem + "trafin" + "oil") ──────────────
  const Brand = {
    props: { sub: Boolean },
    template: `
      <div class="brand">
        <svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true">
          <circle cx="20" cy="20" r="19" fill="#ebcd41"/>
          <path d="M20 6.5c5.2 6.5 8.8 10.4 8.8 15.4a8.8 8.8 0 0 1-17.6 0C11.2 16.9 14.8 13 20 6.5z" fill="#2d4156"/><rect x="14.4" y="23.2" width="3.2" height="4.4" rx=".8" fill="#ebcd41"/><rect x="18.4" y="19.8" width="3.2" height="7.8" rx=".8" fill="#ebcd41"/><rect x="22.4" y="16.2" width="3.2" height="11.4" rx=".8" fill="#ebcd41"/>
        </svg>
        <span class="wordmark">trafin<i>oil</i><small v-if="sub">Worklog</small></span>
      </div>`,
  };

  // ── Login page ─────────────────────────────────────────────────────────────
  const LoginPage = {
    components: { Brand },
    template: `
      <div class="login-wrap">
        <div class="prefs">
          <span class="lang" @click="toggleLang">{{ lang === 'cs' ? 'English' : 'Čeština' }}</span>
        </div>
        <div class="login-card">
          <Brand sub />
          <h1>{{ t('Přihlášení') }}</h1>
          <p>{{ t('Pokračujte do aplikace Worklog') }}</p>
          <a-form layout="vertical" @submit.prevent="submit">
            <a-form-item :label="t('Přihlašovací jméno')">
              <a-input v-model:value="user" size="large" autocomplete="username" autofocus />
            </a-form-item>
            <a-form-item :label="t('Heslo')">
              <a-input-password v-model:value="pass" size="large" autocomplete="current-password" />
            </a-form-item>
            <a-alert v-if="error" type="error" :message="error" show-icon style="margin-bottom:8px" />
            <div class="login-actions">
              <a-button type="primary" size="large" html-type="submit" :loading="busy" :disabled="!user || !pass">{{ t('Přihlásit se') }}</a-button>
            </div>
          </a-form>
        </div>
      </div>`,
    setup() {
      const user = ref(''), pass = ref(''), busy = ref(false), error = ref('');
      const submit = async () => {
        busy.value = true; error.value = '';
        try { await login(user.value.trim(), pass.value); location.hash = '#/dashboard'; }
        catch (e) { error.value = e.code === 'AUTH_INVALID_CREDENTIALS' ? t('Nesprávné jméno nebo heslo.') : errText(e); }
        finally { busy.value = false; }
      };
      return { user, pass, busy, error, submit, theme, lang, toggleLang };
    },
  };

  // ── Stacked bar chart (shared by the "by project" and "by developer" charts) ─
  const StackChart = {
    props: { buckets: Array, series: Array, dense: Boolean, fmt: Function, max: Number },
    template: `
      <div>
        <div class="chart" :class="{ dense }">
          <div class="col" v-for="m in buckets" :key="m.key">
            <div class="tot">{{ m.v ? fmt(m.v) : '' }}</div>
            <div class="stack" :style="{ height: (m.v / max * 190) + 'px' }">
              <div v-for="p in series" :key="p.code" class="seg" :title="m.label + ' · ' + p.code + ': ' + fmt(m.by[p.code] || 0)"
                   :style="{ height: ((m.by[p.code] || 0) / (m.v || 1) * 100) + '%', background: p.color }"></div>
            </div>
          </div>
        </div>
        <div class="xlabels" :class="{ dense }"><div v-for="m in buckets" :key="m.key">{{ m.label }}</div></div>
        <div class="legend"><span v-for="p in series" :key="p.code"><i :style="{ background: p.color }"></i>{{ p.code }}</span></div>
      </div>`,
  };

  // ── Dashboard ──────────────────────────────────────────────────────────────
  const DashboardPage = {
    components: { StackChart },
    template: `
      <div>
        <div class="page-head">
          <h1>{{ t('Přehled') }}</h1>
          <a-segmented v-model:value="period" :options="rangeOptions" />
          <a-segmented v-if="canCost" v-model:value="metric" :options="metricOptions" />
          <span class="grow"></span>
          <a-select v-if="admin" v-model:value="member" style="width:240px" show-search option-filter-prop="label"
                    :options="memberOptions" :placeholder="t('Celý tým')" />
        </div>
        <a-alert v-if="canCost && ratesMissing" type="warning" show-icon style="margin-bottom:12px" :message="t('Individuální sazby nejsou k dispozici (chybí migrace), počítá se s výchozí sazbou.')" />
        <a-spin :spinning="loading">
          <div class="kpis">
            <div class="card kpi"><h3>{{ t('Odpracováno') }}</h3><div class="val">{{ fmtH(totalSec) }}</div><div class="sub">{{ scopeLabel }}</div></div>
            <div v-if="canCost" class="card kpi"><h3>{{ t('Náklady') }}</h3><div class="val">{{ fmtMoney(totalCost) }}</div><div class="sub">{{ t('průměrná sazba {rate}', { rate: fmtRate(totalSec ? totalCost / (totalSec / 3600) : 0) }) }}</div></div>
            <div class="card kpi"><h3>{{ t('Záznamů') }}</h3><div class="val">{{ rows.length }}</div><div class="sub">{{ periodLabel }}</div></div>
            <div class="card kpi"><h3>{{ avgTitle }}</h3><div class="val">{{ fmtV(avg) }}</div><div class="sub">{{ isTeam && admin ? t('celý tým') : t('člen') }}</div></div>
            <div v-if="isTeam && admin" class="card kpi"><h3>{{ t('Aktivních členů') }}</h3><div class="val">{{ memberRows.length }}</div><div class="sub">{{ t('průměr {a} / člen', { a: fmtV(memberRows.length ? total / memberRows.length : 0) }) }}</div></div>
            <div v-else class="card kpi"><h3>{{ t('Nejvíc času') }}</h3><div class="val">{{ topProject ? topProject.name : '—' }}</div><div class="sub">{{ topProject ? fmtV(topProject.v) : '' }}</div></div>
          </div>

          <div class="grid2">
            <div class="card">
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px">
                <h3>{{ cTitle }}</h3>
                <a-segmented v-if="showGroup" size="small" v-model:value="groupBy" :options="groupOptions" />
              </div>
              <StackChart v-if="rows.length" :buckets="cBuckets" :series="cSeries" :dense="dense" :fmt="fmtV" :max="maxMonth" />
              <a-empty v-else :description="t('V tomto období nejsou žádné záznamy')" />
            </div>

            <div class="card">
              <template v-if="isTeam && admin">
                <h3>{{ t('Podle členů týmu') }}</h3>
                <div v-for="r in memberRows" :key="r.id" class="bar-row clickable" @click="member = r.id" :title="t('Zobrazit {name}', { name: r.name })">
                  <div class="n">{{ r.name }}</div>
                  <div class="bar"><b :style="{ width: (r.v / (memberRows[0] ? memberRows[0].v || 1 : 1) * 100) + '%' }"></b></div>
                  <div class="h">{{ fmtV(r.v) }}</div>
                </div>
              </template>
              <template v-else>
                <h3>{{ issuesTitle }}</h3>
                <div v-for="r in topIssues" :key="r.key" class="bar-row">
                  <div class="n"><a v-if="r.url" :href="r.url" target="_blank" rel="noopener">{{ r.key }}</a><span v-else>{{ r.key }}</span></div>
                  <div class="bar"><b :style="{ width: (r.v / (topIssues[0].v || 1) * 100) + '%' }"></b></div>
                  <div class="h">{{ fmtV(r.v) }}</div>
                </div>
                <a-empty v-if="!topIssues.length" :image="null" :description="t('Žádné úkoly')" />
              </template>
            </div>
          </div>

          <div class="card">
            <h3>{{ tableTitle }}</h3>
            <a-table :columns="tableColumns" :data-source="tableRows" :pagination="false" size="small" row-key="key" :scroll="{ x: 'max-content' }"
                     :row-class-name="(r) => (r.total ? 'total-row' : (r.memberId ? 'clickable' : ''))"
                     :custom-row="(r) => ({ onClick: () => r.memberId && (member = r.memberId) })">
              <template #bodyCell="{ column, record, text }">
                <template v-if="column.key === 'name'"><b v-if="record.total">{{ text }}</b><span v-else>{{ text }}</span></template>
                <template v-else><span :style="record.total ? 'font-weight:500' : ''">{{ text ? cellFmt(text) : '' }}</span></template>
              </template>
            </a-table>
          </div>
        </a-spin>
      </div>`,
    setup() {
      const admin = computed(() => isAdmin());
      const canCost = computed(() => canSeeCosts());
      const period = ref('6');
      // admins start on costs by developer (the most telling view); everyone else sees hours by project
      const metric = ref(isAdmin() ? 'cost' : 'hours');
      const rangeOptions = computed(() => [
        { label: t('Aktuální týden'), value: 'week' }, { label: t('Aktuální měsíc'), value: 'month' }, { label: t('Předchozí měsíc'), value: 'prev' },
        { label: t('3 měsíce'), value: '3' }, { label: t('6 měsíců'), value: '6' }, { label: t('12 měsíců'), value: '12' },
      ]);
      const metricOptions = computed(() => [{ label: t('Hodiny'), value: 'hours' }, { label: t('Náklady'), value: 'cost' }]);
      const byDay = computed(() => ['week', 'month', 'prev'].includes(period.value));
      const periodLabel = computed(() => t({ week: 'aktuální týden', month: 'aktuální měsíc', prev: 'předchozí měsíc', 3: 'za 3 měsíce', 6: 'za 6 měsíců', 12: 'za 12 měsíců' }[period.value]));
      /** [from, to) as dayjs dates: the whole bucket range of the selected view. */
      const range = computed(() => {
        const now = dayjs();
        if (period.value === 'week') return [now.startOf('week'), now.startOf('week').add(7, 'day')];
        if (period.value === 'month') return [now.startOf('month'), now.add(1, 'month').startOf('month')];
        if (period.value === 'prev') return [now.subtract(1, 'month').startOf('month'), now.startOf('month')];
        const n = Number(period.value);
        return [now.startOf('month').subtract(n - 1, 'month'), now.add(1, 'month').startOf('month')];
      });
      const bucketOf = (r) => r.started_at.slice(0, byDay.value ? 10 : 7);
      const member = ref(null);
      const raw = ref([]);
      const costs = ref({});
      const defaultRate = ref(100);
      const ratesMissing = ref(false);
      const loading = ref(false);

      const load = async () => {
        loading.value = true;
        try {
          const from = range.value[0].format('YYYY-MM-DD'), to = range.value[1].format('YYYY-MM-DD');
          raw.value = await loadWorklogs(from, to);
          costs.value = {}; ratesMissing.value = false;
          if (canCost.value) {
            try {
              if (admin.value) defaultRate.value = ((await getMask('lookup.defaultRate'))[0] || {}).hourly_rate ?? defaultRate.value;
              const map = {};
              (await getMask('reports.costs', { from, to })).forEach((c) => { map[c.id] = c.cost; });
              costs.value = map;
            } catch (e) { ratesMissing.value = true; } // user_rates table missing: fall back to the default rate
          }
        } catch (e) { message.error(errText(e)); } finally { loading.value = false; }
      };
      watch([period, () => ui.version], load);
      onMounted(load);

      // rows with their cost (admin and user_costs; elsewhere cost stays 0 and is never shown)
      const all = computed(() => (canCost.value
        ? raw.value.map((r) => ({ ...r, cost: ratesMissing.value ? r.seconds / 3600 * defaultRate.value : (costs.value[r.id] ?? 0) }))
        : raw.value));
      const isCost = computed(() => canCost.value && metric.value === 'cost');
      const val = (r) => (isCost.value ? r.cost : r.seconds);
      const fmtV = (v) => (isCost.value ? fmtMoney(v) : fmtH(v));
      const cellFmt = (v) => (isCost.value ? nf0(v) : nfmt(v));
      const toCell = (v) => (isCost.value ? v : v / 3600);

      const isTeam = computed(() => member.value === null || member.value === undefined);
      const rows = computed(() => (admin.value && member.value ? all.value.filter((r) => r.user_id === member.value) : all.value));
      const totalSec = computed(() => rows.value.reduce((s, r) => s + r.seconds, 0));
      const totalCost = computed(() => rows.value.reduce((s, r) => s + (r.cost || 0), 0));
      const total = computed(() => (isCost.value ? totalCost.value : totalSec.value));
      const scopeLabel = computed(() => {
        if (!admin.value) return t('moje záznamy');
        const m = member.value && all.value.find((r) => r.user_id === member.value);
        return m ? m.display_name : t('celý tým');
      });

      const projects = computed(() => {
        const sums = {};
        rows.value.forEach((r) => { const c = r.project || '—'; sums[c] = (sums[c] || 0) + val(r); });
        return Object.entries(sums).sort((a, b) => b[1] - a[1]).map(([code, v], i) => ({ code, v, color: COLORS[i % COLORS.length] }));
      });
      const topProject = computed(() => (projects.value[0] ? { name: projects.value[0].code, v: projects.value[0].v } : null));

      const monthKeys = computed(() => {
        const out = [];
        if (byDay.value) { for (let d = range.value[0]; d.isBefore(range.value[1]); d = d.add(1, 'day')) out.push(d.format('YYYY-MM-DD')); }
        else { for (let m = range.value[0]; m.isBefore(range.value[1]); m = m.add(1, 'month')) out.push(m.format('YYYY-MM')); }
        return out;
      });
      const bucketLabel = (key) => {
        if (!byDay.value) return monthLabel(key);
        const d = dayjs(key);
        return period.value === 'week' ? `${d.format('dd')} ${d.format('D.M.')}` : d.format('D');
      };
      const monthList = computed(() => monthKeys.value.map((key) => {
        const byProject = {}; let v = 0;
        rows.value.forEach((r) => {
          if (bucketOf(r) !== key) return;
          const c = r.project || '—'; byProject[c] = (byProject[c] || 0) + val(r); v += val(r);
        });
        return { key, label: bucketLabel(key), v, by: byProject };
      }));
      const dense = computed(() => monthKeys.value.length > 14);
      // by developer: same buckets, split by member (largest first; the palette repeats after 12)
      const DEV_COLORS = ['#1a73e8', '#34a853', '#fbbc04', '#ea4335', '#a142f4', '#00acc1', '#ff6d01', '#e91e63', '#009688', '#795548', '#607d8b', '#9e9d24'];
      const devSeries = computed(() => memberRows.value.map((m, i) => ({ code: m.name, color: DEV_COLORS[i % DEV_COLORS.length] })));
      const groupBy = ref(isAdmin() ? 'dev' : 'project');
      const groupOptions = computed(() => [{ label: t('Projekt'), value: 'project' }, { label: t('Vývojář'), value: 'dev' }]);
      const showGroup = computed(() => admin.value && isTeam.value);          // developers only make sense for the whole team
      const byDev = computed(() => showGroup.value && groupBy.value === 'dev');
      const devBuckets = computed(() => monthKeys.value.map((key) => {
        const by = {}; let v = 0;
        rows.value.forEach((r) => { if (bucketOf(r) !== key) return; by[r.display_name] = (by[r.display_name] || 0) + val(r); v += val(r); });
        return { key, label: bucketLabel(key), v, by };
      }));
      const maxMonth = computed(() => Math.max(1, ...monthList.value.map((m) => m.v)));
      // Average: per working day (Mon–Fri up to today) in day views, per month otherwise.
      const avgTitle = computed(() => {
        const base = byDay.value ? t('Průměr za pracovní den') : t('Průměr za měsíc');
        return isCost.value ? t(byDay.value ? 'Průměr za pracovní den (náklady)' : 'Průměr za měsíc (náklady)') : base;
      });
      const avg = computed(() => {
        if (!byDay.value) return total.value / monthKeys.value.length;
        const end = dayjs().isBefore(range.value[1]) ? dayjs() : range.value[1].subtract(1, 'day');
        let n = 0;
        for (let d = range.value[0]; !d.isAfter(end, 'day'); d = d.add(1, 'day')) if (d.day() % 6 !== 0) n++;
        return total.value / Math.max(1, n);
      });

      const memberRows = computed(() => {
        const map = {};
        all.value.forEach((r) => {
          const m = (map[r.user_id] = map[r.user_id] || { id: r.user_id, name: r.display_name, v: 0, byMonth: {} });
          m.v += val(r); const k = bucketOf(r); m.byMonth[k] = (m.byMonth[k] || 0) + val(r);
        });
        return Object.values(map).sort((a, b) => b.v - a.v);
      });
      const topIssues = computed(() => {
        const map = {};
        rows.value.forEach((r) => { if (!r.issue) return; (map[r.issue] = map[r.issue] || { key: r.issue, url: r.url, v: 0 }).v += val(r); });
        return Object.values(map).sort((a, b) => b.v - a.v).slice(0, 10);
      });
      const memberOptions = computed(() => [{ label: t('Celý tým'), value: null }, ...memberRows.value.map((r) => ({ label: r.name, value: r.id }))]);

      const chartTitle = computed(() => (isCost.value
        ? t(byDay.value ? 'Náklady po dnech podle projektu' : 'Náklady po měsících podle projektu')
        : t(byDay.value ? 'Hodiny po dnech podle projektu' : 'Hodiny po měsících podle projektu')));
      const cBuckets = computed(() => (byDev.value ? devBuckets.value : monthList.value));
      const cSeries = computed(() => (byDev.value ? devSeries.value : projects.value));
      const cTitle = computed(() => (byDev.value ? devChartTitle.value : chartTitle.value));
      const devChartTitle = computed(() => (isCost.value
        ? t(byDay.value ? 'Náklady po dnech podle vývojáře' : 'Náklady po měsících podle vývojáře')
        : t(byDay.value ? 'Hodiny po dnech podle vývojáře' : 'Hodiny po měsících podle vývojáře')));
      const issuesTitle = computed(() => t(isCost.value ? 'Nejvíc nákladů podle úkolů' : 'Nejvíc hodin podle úkolů'));
      const tableTitle = computed(() => `${t(isTeam.value && admin.value ? 'Členové' : 'Projekty')} ${t(byDay.value ? '× dny' : '× měsíce')} ${t(isCost.value ? '(náklady)' : '(hodiny)')}`);
      const tableColumns = computed(() => [
        { title: isTeam.value && admin.value ? t('Člen') : t('Projekt'), dataIndex: 'name', key: 'name', fixed: 'left' },
        ...monthList.value.map((m) => ({ title: m.label, dataIndex: m.key, key: m.key, align: 'right' })),
        { title: t('Celkem'), dataIndex: 'sum', key: 'sum', align: 'right' },
      ]);
      const tableRows = computed(() => {
        const mk = monthKeys.value;
        const toRow = (key, name, byMonth, memberId) => {
          const r = { key, name, memberId, sum: toCell(Object.values(byMonth).reduce((s, v) => s + v, 0)) };
          mk.forEach((k) => { r[k] = toCell(byMonth[k] || 0); });
          return r;
        };
        let list;
        if (isTeam.value && admin.value) list = memberRows.value.map((m) => toRow('m' + m.id, m.name, m.byMonth, m.id));
        else {
          const map = {};
          rows.value.forEach((r) => { const c = r.project || '—'; const k = bucketOf(r); map[c] = map[c] || {}; map[c][k] = (map[c][k] || 0) + val(r); });
          list = Object.entries(map).sort((a, b) => Object.values(b[1]).reduce((s, v) => s + v, 0) - Object.values(a[1]).reduce((s, v) => s + v, 0)).map(([c, bm]) => toRow('p' + c, c, bm, null));
        }
        const tot = {}; mk.forEach((k) => { tot[k] = toCell(monthList.value.find((m) => m.key === k).v); });
        list.push({ key: 'total', name: isTeam.value && admin.value ? t('Celý tým') : t('Celkem'), total: true, sum: toCell(total.value), ...tot });
        return list;
      });

      return { admin, canCost, period, metric, rangeOptions, metricOptions, byDay, periodLabel, member, memberOptions, loading, ratesMissing, isTeam, rows, total, totalSec, totalCost,
               scopeLabel, projects, topProject, monthList, maxMonth, dense, cBuckets, cSeries, cTitle, groupBy, groupOptions, showGroup, avgTitle, avg, memberRows, topIssues, chartTitle, issuesTitle, tableTitle, tableColumns, tableRows,
               fmtH, fmtV, fmtMoney, fmtRate, cellFmt };
    },
  };

  // ── Worklogs grid ──────────────────────────────────────────────────────────
  const WorklogsPage = {
    template: `
      <div>
        <div class="page-head">
          <h1>{{ t('Záznamy') }}</h1>
          <span class="grow"></span>
          <a-button @click="exportCsv" :disabled="!sorted.length"><template #icon><span class="ms" style="font-size:18px">download</span></template>&nbsp;{{ t('Export CSV') }}</a-button>
          <a-button type="primary" @click="openModal()"><template #icon><span class="ms" style="font-size:18px">add</span></template>&nbsp;{{ t('Nový záznam') }}</a-button>
        </div>
        <div class="filters">
          <a-range-picker v-model:value="range" format="DD.MM.YYYY" :allow-clear="false" :presets="presets" />
          <a-select v-if="admin" v-model:value="userFilter" style="width:220px" show-search option-filter-prop="label" allow-clear
                    :placeholder="t('Všichni členové')" :options="userOptions" />
          <a-input-search v-model:value="search" :placeholder="t('Hledat v úkolu a popisu')" allow-clear style="width:260px" />
        </div>
        <div class="total-bar"><span>{{ t('Záznamů:') }} <b>{{ sorted.length }}</b></span><span>{{ t('Celkem:') }} <b>{{ fmtH(sum) }}</b></span></div>
        <a-table :columns="columns" :data-source="sorted" :loading="loading" row-key="id" size="middle"
                 :pagination="{ current: page, pageSize: pageSize, showSizeChanger: true, pageSizeOptions: ['25','50','100','200'], showTotal: (n) => t('{n} záznamů', { n }) }"
                 @change="onChange" :scroll="{ x: 'max-content' }">
          <template #bodyCell="{ column, record }">
            <template v-if="isEd(record, column.key)">
              <input class="inl-input" :class="'k-' + column.key" v-model="ed.value" spellcheck="false" autocomplete="off"
                     :placeholder="column.key === 'started_at' ? 'DD.MM.YYYY HH:mm' : column.key === 'seconds' ? '1h 30m' : column.key === 'issue' ? 'APS-2232' : ''"
                     @vue:mounted="(n) => { n.el.focus(); n.el.select(); }"
                     @keydown.enter.prevent="commit(record)" @keydown.esc.prevent="cancelEdit" @blur="commit(record)" />
            </template>
            <template v-else-if="column.key === 'started_at'"><span class="inl" :title="t('Klikněte pro úpravu')" @click="startEdit(record, 'started_at')">{{ fmtDateTime(record.started_at) }}</span></template>
            <template v-else-if="column.key === 'issue'">
              <span class="inl" :title="t('Klikněte pro úpravu')" @click="startEdit(record, 'issue')">
                <a v-if="record.url && record.issue" :href="record.url" target="_blank" rel="noopener" @click.stop>{{ record.issue }}</a>
                <span v-else class="muted">—</span>
              </span>
            </template>
            <template v-else-if="column.key === 'seconds'"><span class="inl num" :title="t('Klikněte pro úpravu')" @click="startEdit(record, 'seconds')">{{ fmtDur(record.seconds) }}</span></template>
            <template v-else-if="column.key === 'description'">
              <span class="inl desc" :title="record.description || t('Klikněte pro úpravu')" @click="startEdit(record, 'description')">{{ record.description || '—' }}</span>
            </template>
            <template v-else-if="column.key === 'actions'">
              <a-tooltip :title="t('Upravit')"><button class="icon-btn" style="width:34px;height:34px" @click="openModal(record)"><span class="ms" style="font-size:20px">edit</span></button></a-tooltip>
              <a-tooltip :title="t('Smazat')"><button class="icon-btn" style="width:34px;height:34px" @click="remove(record)"><span class="ms" style="font-size:20px">delete</span></button></a-tooltip>
            </template>
          </template>
        </a-table>
      </div>`,
    setup() {
      const admin = computed(() => isAdmin());
      const range = ref([dayjs().startOf('month'), dayjs()]);
      const presets = computed(() => [
        { label: t('Tento měsíc'), value: [dayjs().startOf('month'), dayjs()] },
        { label: t('Minulý měsíc'), value: [dayjs().subtract(1, 'month').startOf('month'), dayjs().subtract(1, 'month').endOf('month')] },
        { label: t('Posledních 30 dní'), value: [dayjs().subtract(29, 'day'), dayjs()] },
        { label: t('Posledních 6 měsíců'), value: [dayjs().startOf('month').subtract(5, 'month'), dayjs()] },
      ]);
      const userFilter = ref(undefined), search = ref('');
      const data = ref([]), loading = ref(false);
      const sort = reactive({ field: 'started_at', order: 'descend' });
      const page = ref(1), pageSize = ref(25);

      const load = async () => {
        loading.value = true;
        try { data.value = await loadWorklogs(range.value[0].format('YYYY-MM-DD'), range.value[1].add(1, 'day').format('YYYY-MM-DD')); }
        catch (e) { message.error(errText(e)); } finally { loading.value = false; }
      };
      watch(range, () => { page.value = 1; load(); });
      watch(() => ui.version, load);
      onMounted(load);

      const userOptions = computed(() => {
        const m = new Map(); data.value.forEach((r) => m.set(r.user_id, r.display_name));
        return [...m].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, 'cs'));
      });
      const filtered = computed(() => {
        const q = search.value.trim().toLowerCase();
        return data.value.filter((r) => (!userFilter.value || r.user_id === userFilter.value)
          && (!q || (r.issue || '').toLowerCase().includes(q) || (r.description || '').toLowerCase().includes(q)));
      });
      const sorted = computed(() => {
        const k = sort.field, dir = sort.order === 'ascend' ? 1 : -1;
        if (!k || !sort.order) return filtered.value;
        return [...filtered.value].sort((a, b) => {
          const x = a[k] ?? '', y = b[k] ?? '';
          return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'cs', { numeric: true })) * dir;
        });
      });
      const sum = computed(() => filtered.value.reduce((s, r) => s + r.seconds, 0));

      const col = (title, key, extra = {}) => ({ title, dataIndex: key, key, sorter: true, sortOrder: sort.field === key ? sort.order : null, ...extra });
      const columns = computed(() => [
        col(t('Datum a čas'), 'started_at', { width: 160 }),
        ...(admin.value ? [col(t('Člen'), 'display_name', { width: 170 })] : []),
        col(t('Úkol'), 'issue', { width: 110 }),
        col(t('Projekt'), 'project', { width: 90 }),
        col(t('Délka'), 'seconds', { width: 110, align: 'right' }),
        { title: t('Popis'), dataIndex: 'description', key: 'description' },
        { title: '', key: 'actions', width: 90, fixed: 'right' },
      ]);
      const onChange = (pg, _f, s) => {
        page.value = pg.current; pageSize.value = pg.pageSize;
        sort.field = s && s.order ? s.field : null; sort.order = s && s.order ? s.order : null;
      };

      // ── inline editing (click a cell, Enter/blur saves, Esc cancels) ──
      const ed = reactive({ id: null, key: null, value: '', busy: false });
      const isEd = (r, k) => ed.id === r.id && ed.key === k;
      const startEdit = (r, k) => {
        if (ed.busy) return;
        ed.id = r.id; ed.key = k;
        ed.value = k === 'started_at' ? fmtDateTime(r.started_at) : k === 'seconds' ? fmtDur(r.seconds).replace(/ /g, '')
          : k === 'issue' ? (r.issue || '') : (r.description || '');
      };
      const cancelEdit = () => { ed.id = null; ed.key = null; };
      const commit = async (r) => {
        if (ed.id !== r.id || ed.busy) return;
        const k = ed.key, v = ed.value.trim();
        const data = {};
        try {
          if (k === 'started_at') {
            const m = v.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/);
            if (!m) throw new ApiError({ message: t('Datum zadejte jako DD.MM.RRRR HH:mm.') });
            const d = dayjs(new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)));
            if (d.date() !== +m[1] || d.month() !== +m[2] - 1) throw new ApiError({ message: t('Neplatné datum.') });
            data.started_at = d.format('YYYY-MM-DD HH:mm:ss');
            if (data.started_at === r.started_at) return cancelEdit();
          } else if (k === 'seconds') {
            const sec = parseDur(v);
            if (!sec || sec <= 0) throw new ApiError({ message: t('Zadejte platnou délku, např. 1h 30m.') });
            if (sec > 86400) throw new ApiError({ message: t('Záznam nemůže být delší než 24 hodin.') });
            if (sec === r.seconds) return cancelEdit();
            data.seconds = sec;
          } else if (k === 'issue') {
            const key = v.toUpperCase();
            if (key === (r.issue || '')) return cancelEdit();
            if (key && !/^[A-Z][A-Z0-9]*-\d+$/.test(key)) throw new ApiError({ message: t('Klíč úkolu musí mít tvar např. APS-2232.') });
            ed.busy = true;
            if (!lookups.loaded) await loadLookups();
            data.issue_id = key ? (await ensureIssue(key)).id : null;
            data.project_id = null;
          } else {
            if (v === (r.description || '')) return cancelEdit();
            data.description = v || null;
          }
          ed.busy = true;
          await mutate([{ table: 'worklogs', action: 'update', filter: { id: r.id }, data }]);
          message.success(t('Záznam uložen'));
          cancelEdit(); ui.version++;
        } catch (e) { message.error(errText(e)); if (k === 'issue') cancelEdit(); }
        finally { ed.busy = false; }
      };

      const remove = (r) => Modal.confirm({
        title: t('Smazat záznam?'),
        content: `${fmtDateTime(r.started_at)} · ${r.issue || r.project || ''} · ${fmtDur(r.seconds)}`,
        okText: t('Smazat'), okType: 'danger', cancelText: t('Zrušit'), centered: true,
        async onOk() {
          try { await mutate([{ table: 'worklogs', action: 'delete', filter: { id: r.id } }]); message.success(t('Záznam smazán')); ui.version++; }
          catch (e) { message.error(errText(e)); }
        },
      });

      const exportCsv = () => {
        const esc = (v) => '"' + String(v ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"';
        const head = [t('Datum'), t('Čas'), t('Člen'), t('Úkol'), t('Projekt'), t('Hodiny'), t('Popis'), t('Odkaz')];
        const lines = sorted.value.map((r) => [fmtDate(r.started_at), r.started_at.slice(11, 16), r.display_name, r.issue || '', r.project || '', fmtH2(r.seconds), r.description || '', r.issue ? r.url : ''].map(esc).join(';'));
        const blob = new Blob(['﻿' + [head.map(esc).join(';'), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `worklog_${range.value[0].format('YYYY-MM-DD')}_${range.value[1].format('YYYY-MM-DD')}.csv`;
        document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(a.href);
      };

      return { admin, range, presets, userFilter, search, userOptions, loading, sorted, sum, columns, onChange, page, pageSize, remove, exportCsv, openModal, fmtH, fmtDur, fmtDateTime, ed, isEd, startEdit, cancelEdit, commit };
    },
  };

  // ── Quick entry: one line, e.g. "1,5h APS-2236" ────────────────────────────
  const QuickAdd = {
    template: `
      <div class="quick">
        <div class="quick-row">
          <span class="ms quick-ico">bolt</span>
          <input class="quick-input" v-model="text" :disabled="saving" spellcheck="false" autocomplete="off"
                 :placeholder="t('Rychlý zápis: 1,5h APS-2236  ·  20.4.2027 30m APS-654  ·  19.4.2027 1d APS-555 školení')"
                 @keydown.enter.prevent="save" />
          <button class="quick-go" :disabled="saving || !ready" @click="save"><span class="ms">keyboard_return</span></button>
        </div>
        <div class="quick-prev" v-if="text.trim()">
          <template v-if="p.error"><span class="bad">{{ t('Neplatné datum.') }}</span></template>
          <template v-else>
            <span class="chip"><span class="ms">event</span>{{ dateLabel }}</span>
            <span class="chip" :class="{ bad: !p.seconds }"><span class="ms">schedule</span>{{ p.seconds ? fmtDur(p.seconds) : t('chybí délka (např. 1,5h, 30m, 1d)') }}</span>
            <span class="chip"><span class="ms">tag</span>{{ p.issue || t('bez úkolu') }}</span>
            <span class="chip desc" v-if="p.description"><span class="ms">notes</span>{{ p.description }}</span>
          </template>
        </div>
        <div class="quick-prev muted" v-else>{{ t('Datum je volitelné (bez něj dnes), délka např. 30m, 1,5h, 1h30m, 1d (= 8 h), pak klíč úkolu a případný popis.') }}</div>
      </div>`,
    setup() {
      const text = ref(''), saving = ref(false);
      const p = computed(() => parseQuick(text.value));
      const ready = computed(() => !p.value.error && p.value.seconds > 0);
      const day = computed(() => p.value.date || dayjs().startOf('day'));
      const dateLabel = computed(() => (day.value.isSame(dayjs(), 'day') ? t('dnes') + ' · ' : '') + day.value.format('DD.MM.YYYY'));
      onMounted(() => { if (!lookups.loaded) loadLookups().catch(() => {}); });
      const save = async () => {
        const v = p.value;
        if (!text.value.trim()) return;
        if (v.error) return message.warning(t('Neplatné datum.'));
        if (!v.seconds || v.seconds <= 0) return message.warning(t('Zadejte platnou délku, např. 1h 30m.'));
        if (v.seconds > 24 * 3600) return message.warning(t('Záznam nemůže být delší než 24 hodin.'));
        saving.value = true;
        try {
          if (!lookups.loaded) await loadLookups();
          let issueId = null;
          if (v.issue) issueId = (await ensureIssue(v.issue)).id;
          const today = day.value.isSame(dayjs(), 'day');
          const started = (today && !v.wholeDay ? dayjs().second(0) : day.value.hour(8).minute(0).second(0)).format('YYYY-MM-DD HH:mm:ss');
          await mutate([{ table: 'worklogs', action: 'insert', data: { issue_id: issueId, project_id: null, started_at: started, seconds: v.seconds, description: v.description || null } }]);
          message.success(`${t('Záznam přidán')}: ${fmtDur(v.seconds)}${v.issue ? ' · ' + v.issue : ''} · ${day.value.format('DD.MM.YYYY')}`);
          text.value = ''; ui.version++;
        } catch (e) { message.error(errText(e)); } finally { saving.value = false; }
      };
      return { text, saving, p, ready, dateLabel, save, fmtDur };
    },
  };

  // ── Create / edit modal ────────────────────────────────────────────────────
  const WorklogModal = {
    template: `
      <a-modal :open="ui.modal.open" :title="editing ? t('Upravit záznam') : t('Nový záznam')" :confirm-loading="saving" :ok-text="t('Uložit')" :cancel-text="t('Zrušit')"
               width="520px" centered destroy-on-close :mask-closable="false" @ok="save" @cancel="close">
        <a-form layout="vertical" :model="form">
          <a-form-item v-if="admin" :label="t('Člen')" required>
            <a-select v-model:value="form.user_id" show-search option-filter-prop="label" :options="userOptions" />
          </a-form-item>
          <a-form-item :label="t('Úkol (např. APS-2232)')">
            <a-auto-complete v-model:value="form.issue" :options="issueOptions" :filter-option="false" @search="onIssueSearch" allow-clear
                             :placeholder="t('Klíč úkolu, nebo nechte prázdné')" />
            <div class="muted" style="font-size:12px;margin-top:4px">{{ t('Neznámý klíč se založí automaticky.') }}</div>
          </a-form-item>
          <a-form-item v-if="!form.issue" :label="t('Projekt')">
            <a-select v-model:value="form.project_id" allow-clear :placeholder="t('Bez projektu')" :options="projectOptions" />
          </a-form-item>
          <div style="display:flex;gap:12px">
            <a-form-item :label="t('Datum a čas')" style="flex:1" required>
              <a-date-picker v-model:value="form.started" show-time format="DD.MM.YYYY HH:mm" style="width:100%" :allow-clear="false" />
            </a-form-item>
            <a-form-item :label="t('Délka')" style="width:160px" required :validate-status="durInvalid ? 'error' : ''" :help="durInvalid ? t('např. 1h 30m, 45m, 1:30') : ''">
              <a-input v-model:value="form.dur" placeholder="1h 30m" />
            </a-form-item>
          </div>
          <a-form-item :label="t('Popis')">
            <a-textarea v-model:value="form.description" :rows="3" :maxlength="1000" show-count />
          </a-form-item>
        </a-form>
      </a-modal>`,
    setup() {
      const admin = computed(() => isAdmin());
      const saving = ref(false);
      const editing = computed(() => !!(ui.modal.record && ui.modal.record.id));
      const form = reactive({ user_id: null, issue: '', project_id: undefined, started: dayjs(), dur: '', description: '' });
      const issueQuery = ref('');
      const durInvalid = computed(() => form.dur.trim() !== '' && parseDur(form.dur) === null);

      watch(() => ui.modal.open, async (open) => {
        if (!open) return;
        if (!lookups.loaded) { try { await loadLookups(); } catch (e) { message.error(errText(e)); } }
        const r = ui.modal.record;
        issueQuery.value = '';
        if (r) {
          Object.assign(form, { user_id: r.user_id, issue: r.issue || '', project_id: r.issue ? undefined : (r.project_id ?? undefined),
            started: dayjs(r.started_at), dur: fmtDur(r.seconds).replace(/ /g, ''), description: r.description || '' });
        } else {
          const pf = ui.prefill || {};
          Object.assign(form, { user_id: auth.user.id, issue: pf.issue || '', project_id: undefined,
            started: pf.date && !dayjs(pf.date).isSame(dayjs(), 'day') ? dayjs(pf.date).hour(8).minute(0).second(0) : dayjs(),
            dur: pf.dur || '', description: pf.description || '' });
        }
        ui.prefill = null;
      }, { immediate: true }); // immediate: the deep link may open the dialog before it is mounted

      const userOptions = computed(() => lookups.users.filter((u) => u.is_active).map((u) => ({ value: u.id, label: u.display_name })));
      const projectOptions = computed(() => lookups.projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })));
      const issueOptions = computed(() => {
        const q = (issueQuery.value || form.issue || '').toLowerCase();
        return lookups.issues.filter((i) => !q || i.issue.toLowerCase().includes(q)).slice(0, 30).map((i) => ({ value: i.issue }));
      });
      const onIssueSearch = (v) => { issueQuery.value = v; };
      const close = () => { ui.modal.open = false; };

      const save = async () => {
        const seconds = parseDur(form.dur);
        if (!seconds || seconds <= 0) return message.warning(t('Zadejte platnou délku, např. 1h 30m.'));
        if (!form.started) return message.warning(t('Zadejte datum a čas.'));
        saving.value = true;
        try {
          const key = (form.issue || '').trim().toUpperCase();
          let issueId = null, projectId = null;
          if (key) {
            if (!/^[A-Z][A-Z0-9]*-\d+$/.test(key)) throw new ApiError({ message: t('Klíč úkolu musí mít tvar např. APS-2232.') });
            const issue = await ensureIssue(key);
            issueId = issue.id;
          } else projectId = form.project_id ?? null;

          const data = { issue_id: issueId, project_id: projectId, started_at: form.started.format('YYYY-MM-DD HH:mm:ss'), seconds, description: form.description.trim() || null };
          if (admin.value) data.user_id = form.user_id;
          if (editing.value) await mutate([{ table: 'worklogs', action: 'update', filter: { id: ui.modal.record.id }, data }]);
          else await mutate([{ table: 'worklogs', action: 'insert', data }]);
          message.success(editing.value ? t('Záznam uložen') : t('Záznam přidán'));
          close(); ui.version++;
        } catch (e) { message.error(errText(e)); } finally { saving.value = false; }
      };
      return { ui, admin, editing, saving, form, userOptions, projectOptions, issueOptions, onIssueSearch, durInvalid, save, close };
    },
  };

  // ── Hourly rates (admin) ───────────────────────────────────────────────────
  // ── Summary: ticket rows × day columns ─────────────────────────────────────
  const SummaryPage = {
    template: `
      <div>
        <div class="page-head">
          <h1>{{ t('Sumář') }}</h1>
          <span class="grow"></span>
          <a-button @click="exportCsv" :disabled="!rows.length"><template #icon><span class="ms" style="font-size:18px">download</span></template>&nbsp;{{ t('Export CSV') }}</a-button>
        </div>
        <div class="filters">
          <a-range-picker v-model:value="range" format="DD.MM.YYYY" :allow-clear="false" :presets="presets" />
          <a-select v-if="admin" v-model:value="userFilter" style="width:220px" show-search option-filter-prop="label" allow-clear
                    :placeholder="t('Všichni členové')" :options="userOptions" />
          <a-input-search v-model:value="search" :placeholder="t('Hledat v úkolu a popisu')" allow-clear style="width:260px" />
        </div>
        <div class="total-bar"><span>{{ t('Úkolů:') }} <b>{{ rows.length }}</b></span><span>{{ t('Celkem:') }} <b>{{ fmtH(grand) }}</b></span></div>
        <a-table class="summary-table" :columns="columns" :data-source="rows" :loading="loading" row-key="key" size="small" :pagination="false"
                 :scroll="{ x: 'max-content' }">
          <template #bodyCell="{ column, record, text }">
            <template v-if="column.key === 'issue'">
              <a v-if="record.url && record.issue" :href="record.url" target="_blank" rel="noopener">{{ record.issue }}</a>
              <span v-else>{{ record.issue || '—' }}</span>
            </template>
            <template v-else-if="column.key === 'total'"><b>{{ cell(text) }}</b></template>
            <template v-else>{{ cell(text) }}</template>
          </template>
          <template #summary>
            <a-table-summary fixed>
              <a-table-summary-row class="total-row">
                <a-table-summary-cell :index="0"><b>{{ t('Celkem') }}</b></a-table-summary-cell>
                <a-table-summary-cell :index="1" align="right"><b>{{ cell(grand) }}</b></a-table-summary-cell>
                <a-table-summary-cell v-for="(d, i) in days" :key="d" :index="i + 2" align="right">{{ cell(dayTotals[d]) }}</a-table-summary-cell>
              </a-table-summary-row>
            </a-table-summary>
          </template>
        </a-table>
      </div>`,
    setup() {
      const admin = computed(() => isAdmin());
      const range = ref([dayjs().startOf('month'), dayjs()]);
      const presets = computed(() => [
        { label: t('Tento měsíc'), value: [dayjs().startOf('month'), dayjs()] },
        { label: t('Minulý měsíc'), value: [dayjs().subtract(1, 'month').startOf('month'), dayjs().subtract(1, 'month').endOf('month')] },
        { label: t('Posledních 30 dní'), value: [dayjs().subtract(29, 'day'), dayjs()] },
      ]);
      const userFilter = ref(undefined), search = ref('');
      const data = ref([]), loading = ref(false);
      const load = async () => {
        loading.value = true;
        try { data.value = await loadWorklogs(range.value[0].format('YYYY-MM-DD'), range.value[1].add(1, 'day').format('YYYY-MM-DD')); }
        catch (e) { message.error(errText(e)); } finally { loading.value = false; }
      };
      watch(range, load);
      watch(() => ui.version, load);
      onMounted(load);

      const userOptions = computed(() => {
        const m = new Map(); data.value.forEach((r) => m.set(r.user_id, r.display_name));
        return [...m].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, 'cs'));
      });
      const filtered = computed(() => {
        const q = search.value.trim().toLowerCase();
        return data.value.filter((r) => (!userFilter.value || r.user_id === userFilter.value)
          && (!q || (r.issue || '').toLowerCase().includes(q) || (r.description || '').toLowerCase().includes(q)));
      });
      const days = computed(() => {
        const out = []; let d = range.value[0].startOf('day'); const end = range.value[1].startOf('day');
        while (!d.isAfter(end) && out.length < 366) { out.push(d.format('YYYY-MM-DD')); d = d.add(1, 'day'); }
        return out;
      });
      const rows = computed(() => {
        const m = new Map();
        filtered.value.forEach((r) => {
          const key = r.issue_id ? 'i' + r.issue_id : 'p' + (r.project_id || 0);
          let o = m.get(key);
          if (!o) { o = { key, issue: r.issue || '', url: r.url, total: 0, days: {} }; m.set(key, o); }
          const d = r.started_at.slice(0, 10);
          o.total += r.seconds; o.days[d] = (o.days[d] || 0) + r.seconds;
        });
        return [...m.values()].map((o) => ({ ...o, ...Object.fromEntries(Object.entries(o.days).map(([d, s]) => ['d_' + d, s])) }))
          .sort((a, b) => b.total - a.total || a.issue.localeCompare(b.issue, 'cs', { numeric: true }));
      });
      const grand = computed(() => rows.value.reduce((s, r) => s + r.total, 0));
      const dayTotals = computed(() => {
        const o = {}; rows.value.forEach((r) => Object.entries(r.days).forEach(([d, s]) => { o[d] = (o[d] || 0) + s; })); return o;
      });
      const cell = (s) => (s ? fmtH2(s) : '');
      const columns = computed(() => [
        { title: t('Úkol'), key: 'issue', dataIndex: 'issue', width: 110, fixed: 'left' },
        { title: t('Celkem (h)'), key: 'total', dataIndex: 'total', width: 90, align: 'right', fixed: 'left' },
        ...days.value.map((d) => {
          const dt = dayjs(d), we = dt.day() === 0 || dt.day() === 6;
          return { title: dt.format('D.M.') + ' ' + dt.format('dd'), key: 'd_' + d, dataIndex: 'd_' + d, width: 62, align: 'right', className: we ? 'weekend' : '' };
        }),
      ]);
      const exportCsv = () => {
        const esc = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
        const head = [t('Úkol'), t('Celkem (h)'), ...days.value];
        const lines = rows.value.map((r) => [r.issue, cell(r.total), ...days.value.map((d) => cell(r.days[d]))].map(esc).join(';'));
        lines.push([t('Celkem'), cell(grand.value), ...days.value.map((d) => cell(dayTotals.value[d]))].map(esc).join(';'));
        const blob = new Blob(['﻿' + [head.map(esc).join(';'), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
        const el = document.createElement('a');
        el.href = URL.createObjectURL(blob);
        el.download = `sumar_${range.value[0].format('YYYY-MM-DD')}_${range.value[1].format('YYYY-MM-DD')}.csv`;
        document.body.appendChild(el); el.click(); el.remove(); URL.revokeObjectURL(el.href);
      };
      return { admin, range, presets, userFilter, search, userOptions, loading, rows, days, grand, dayTotals, columns, cell, fmtH, exportCsv };
    },
  };

  const RatesPage = {
    template: `
      <div>
        <div class="page-head">
          <h1>{{ t('Hodinové sazby') }}</h1>
          <span class="grow"></span>
          <a-button type="primary" @click="openRate()"><template #icon><span class="ms" style="font-size:18px">add</span></template>&nbsp;{{ t('Nastavit sazbu') }}</a-button>
        </div>
        <p class="muted" style="margin:0 0 12px">{{ t('Sazba platí pro záznamy od zvoleného data. Kdo nemá vlastní sazbu, počítá se s výchozí sazbou {rate}.', { rate: fmtRate(defaultRate) }) }}</p>
        <a-alert v-if="tableMissing" type="warning" show-icon style="margin-bottom:12px"
                 :message="t('Vlastní sazby zatím nelze ukládat: v databázi chybí tabulka user_rates. Spusťte migraci database/migrations/2026-11-user-rates.sql.')" />
        <div class="card" style="margin-bottom:16px">
          <h3>{{ t('Aktuální sazby') }}</h3>
          <a-table :columns="currentColumns" :data-source="currentRows" :pagination="false" size="middle" row-key="id" :loading="loading">
            <template #bodyCell="{ column, record }">
              <template v-if="column.key === 'name'">{{ record.name }}<a-tag v-if="record.inactive" style="margin-left:8px">{{ t('neaktivní') }}</a-tag></template>
              <template v-else-if="column.key === 'rate'"><b>{{ fmtRate(record.rate) }}</b><a-tag v-if="record.isDefault" style="margin-left:8px">{{ t('výchozí') }}</a-tag></template>
              <template v-else-if="column.key === 'from'">{{ record.from ? fmtDate(record.from) : '—' }}</template>
              <template v-else-if="column.key === 'actions'">
                <a-tooltip :title="t('Nastavit sazbu')"><button class="icon-btn" style="width:34px;height:34px" :disabled="tableMissing" @click="openRate({ user_id: record.id })"><span class="ms" style="font-size:20px">edit</span></button></a-tooltip>
              </template>
            </template>
          </a-table>
        </div>
        <div class="card">
          <h3>{{ t('Historie sazeb') }}</h3>
          <a-table :columns="historyColumns" :data-source="historyRows" :pagination="{ pageSize: 15, hideOnSinglePage: true }" size="middle" row-key="id" :loading="loading">
            <template #bodyCell="{ column, record }">
              <template v-if="column.key === 'valid_from'">{{ fmtDate(record.valid_from) }}</template>
              <template v-else-if="column.key === 'hourly_rate'">{{ fmtRate(record.hourly_rate) }}</template>
              <template v-else-if="column.key === 'actions'">
                <a-tooltip :title="t('Upravit')"><button class="icon-btn" style="width:34px;height:34px" @click="openRate(record)"><span class="ms" style="font-size:20px">edit</span></button></a-tooltip>
                <a-tooltip :title="t('Smazat')"><button class="icon-btn" style="width:34px;height:34px" @click="remove(record)"><span class="ms" style="font-size:20px">delete</span></button></a-tooltip>
              </template>
            </template>
          </a-table>
        </div>
      </div>`,
    setup() {
      const loading = ref(false), tableMissing = ref(false), defaultRate = ref(100);
      const load = async () => {
        loading.value = true; tableMissing.value = false;
        try {
          if (!lookups.loaded) await loadLookups();
          defaultRate.value = ((await getMask('lookup.defaultRate'))[0] || {}).hourly_rate ?? defaultRate.value;
          try { lookups.rates = await getTable('user_rates?$top=200&$orderby=' + encodeURIComponent('valid_from desc')); }
          catch (e) { lookups.rates = []; tableMissing.value = true; }
        } catch (e) { message.error(errText(e)); } finally { loading.value = false; }
      };
      watch(() => ui.version, load);
      onMounted(load);

      const name = (id) => (lookups.users.find((u) => u.id === id) || {}).display_name || '#' + id;
      const today = () => dayjs().format('YYYY-MM-DD');
      const currentRows = computed(() => lookups.users.map((u) => {
        const own = lookups.rates.filter((r) => r.user_id === u.id && r.valid_from <= today()).sort((a, b) => b.valid_from.localeCompare(a.valid_from))[0];
        return { id: u.id, name: u.display_name, inactive: !u.is_active, rate: own ? own.hourly_rate : defaultRate.value, from: own ? own.valid_from : null, isDefault: !own };
      }));
      const historyRows = computed(() => [...lookups.rates].sort((a, b) => a.user_id === b.user_id ? b.valid_from.localeCompare(a.valid_from) : name(a.user_id).localeCompare(name(b.user_id), 'cs'))
        .map((r) => ({ ...r, name: name(r.user_id) })));
      const currentColumns = computed(() => [
        { title: t('Člen'), dataIndex: 'name', key: 'name' },
        { title: t('Aktuální sazba'), key: 'rate', align: 'right' },
        { title: t('Platná od'), key: 'from', align: 'right' },
        { title: '', key: 'actions', width: 70 },
      ]);
      const historyColumns = computed(() => [
        { title: t('Člen'), dataIndex: 'name', key: 'name' },
        { title: t('Platná od'), key: 'valid_from', align: 'right' },
        { title: t('Sazba'), key: 'hourly_rate', align: 'right' },
        { title: '', key: 'actions', width: 90 },
      ]);
      const remove = (r) => Modal.confirm({
        title: t('Smazat sazbu?'), content: `${name(r.user_id)} · ${fmtDate(r.valid_from)} · ${fmtRate(r.hourly_rate)}`,
        okText: t('Smazat'), okType: 'danger', cancelText: t('Zrušit'), centered: true,
        async onOk() {
          try { await mutate([{ table: 'user_rates', action: 'delete', filter: { id: r.id } }]); message.success(t('Sazba smazána')); ui.version++; }
          catch (e) { message.error(errText(e)); }
        },
      });
      return { loading, tableMissing, defaultRate, currentRows, historyRows, currentColumns, historyColumns, openRate, remove, fmtRate, fmtDate };
    },
  };

  const RateModal = {
    template: `
      <a-modal :open="ui.rate.open" :title="t('Nastavit hodinovou sazbu')" :confirm-loading="saving" :ok-text="t('Uložit')" :cancel-text="t('Zrušit')"
               width="440px" centered destroy-on-close :mask-closable="false" @ok="save" @cancel="close">
        <a-form layout="vertical">
          <a-form-item :label="t('Člen')" required>
            <a-select v-model:value="form.user_id" show-search option-filter-prop="label" :options="userOptions" :disabled="editing" />
          </a-form-item>
          <a-form-item :label="t('Sazba (Kč/h)')" required>
            <a-input-number v-model:value="form.rate" :min="0" :step="10" :precision="2" style="width:100%" />
          </a-form-item>
          <a-form-item :label="t('Platí od')" required>
            <a-date-picker v-model:value="form.from" format="DD.MM.YYYY" style="width:100%" :allow-clear="false" />
            <div class="muted" style="font-size:12px;margin-top:4px">{{ t('Sazba se použije pro záznamy od tohoto data, starší záznamy zůstanou na dřívější sazbě.') }}</div>
          </a-form-item>
        </a-form>
      </a-modal>`,
    setup() {
      const saving = ref(false);
      const editing = computed(() => !!(ui.rate.record && ui.rate.record.id));
      const form = reactive({ user_id: null, rate: null, from: dayjs() });
      const userOptions = computed(() => lookups.users.map((u) => ({ value: u.id, label: u.display_name + (u.is_active ? '' : ' (' + t('neaktivní') + ')') })));
      watch(() => ui.rate.open, (open) => {
        if (!open) return;
        const r = ui.rate.record || {};
        if (r.id) { Object.assign(form, { user_id: r.user_id, rate: Number(r.hourly_rate), from: dayjs(r.valid_from) }); return; }
        const uid = r.user_id ?? null;
        const has = uid !== null && lookups.rates.some((x) => x.user_id === uid);
        // a user's first rate applies to the whole history; later changes start today
        Object.assign(form, { user_id: uid, rate: null, from: has || uid === null ? dayjs() : dayjs('2000-01-01') });
      });
      watch(() => form.user_id, (uid) => {
        if (editing.value || !ui.rate.open || uid === null) return;
        form.from = lookups.rates.some((x) => x.user_id === uid) ? dayjs() : dayjs('2000-01-01');
      });
      const close = () => { ui.rate.open = false; };
      const save = async () => {
        if (form.rate === null || form.rate === undefined || form.rate === '') return message.warning(t('Zadejte sazbu.'));
        if (form.user_id === null || !form.from) return;
        saving.value = true;
        try {
          const data = { hourly_rate: form.rate, valid_from: form.from.format('YYYY-MM-DD') };
          if (editing.value) await mutate([{ table: 'user_rates', action: 'update', filter: { id: ui.rate.record.id }, data }]);
          else {
            const same = lookups.rates.find((x) => x.user_id === form.user_id && x.valid_from === data.valid_from);
            if (same) await mutate([{ table: 'user_rates', action: 'update', filter: { id: same.id }, data: { hourly_rate: data.hourly_rate } }]);
            else await mutate([{ table: 'user_rates', action: 'insert', data: { user_id: form.user_id, ...data } }]);
          }
          message.success(t('Sazba uložena'));
          close(); ui.version++;
        } catch (e) { message.error(errText(e)); } finally { saving.value = false; }
      };
      return { ui, saving, editing, form, userOptions, save, close };
    },
  };

  // ── Change password modal ──────────────────────────────────────────────────
  const PasswordModal = {
    template: `
      <a-modal :open="ui.pwOpen" :title="t('Změna hesla')" :confirm-loading="saving" :ok-text="t('Změnit heslo')" :cancel-text="t('Zrušit')"
               width="440px" centered destroy-on-close :mask-closable="false" @ok="save" @cancel="close">
        <a-form layout="vertical" @submit.prevent="save">
          <a-form-item :label="t('Současné heslo')">
            <a-input-password v-model:value="form.current" autocomplete="current-password" />
          </a-form-item>
          <a-form-item :label="t('Nové heslo (min. 8 znaků)')" :validate-status="tooShort ? 'error' : ''" :help="tooShort ? t('Heslo musí mít alespoň 8 znaků.') : ''">
            <a-input-password v-model:value="form.next" autocomplete="new-password" />
          </a-form-item>
          <a-form-item :label="t('Nové heslo znovu')" :validate-status="mismatch ? 'error' : ''" :help="mismatch ? t('Hesla se neshodují.') : ''">
            <a-input-password v-model:value="form.again" autocomplete="new-password" />
          </a-form-item>
          <a-alert v-if="error" type="error" :message="error" show-icon />
          <input type="submit" hidden />
        </a-form>
      </a-modal>`,
    setup() {
      const form = reactive({ current: '', next: '', again: '' });
      const saving = ref(false), error = ref('');
      const tooShort = computed(() => form.next !== '' && form.next.length < 8);
      const mismatch = computed(() => form.again !== '' && form.again !== form.next);
      watch(() => ui.pwOpen, (open) => { if (open) { Object.assign(form, { current: '', next: '', again: '' }); error.value = ''; } });
      const close = () => { ui.pwOpen = false; };
      const save = async () => {
        error.value = '';
        if (!form.current || !form.next) return (error.value = t('Vyplňte současné i nové heslo.'));
        if (form.next.length < 8) return (error.value = t('Nové heslo musí mít alespoň 8 znaků.'));
        if (form.next !== form.again) return (error.value = t('Nová hesla se neshodují.'));
        if (form.next === form.current) return (error.value = t('Nové heslo musí být jiné než současné.'));
        saving.value = true;
        try {
          await post({ op: 'auth.change-password', payload: { current_password: form.current, new_password: form.next } });
          // The server revoked all refresh tokens; sign in again with the new password to keep this session.
          await login(auth.user.login, form.next);
          message.success(t('Heslo bylo změněno'));
          close();
        } catch (e) {
          error.value = e.code === 'AUTH_INVALID_CREDENTIALS' ? t('Současné heslo není správné.') : errText(e);
        } finally { saving.value = false; }
      };
      return { ui, form, saving, error, tooShort, mismatch, save, close };
    },
  };


  // ── Reminder (e-mail) modal: own address for the missing-entries reminder, empty = off ───────────────
  const NotifyModal = {
    template: `
      <a-modal :open="ui.notifyOpen" :title="t('Upozornění na chybějící záznamy')" :confirm-loading="saving" :ok-text="t('Uložit')" :cancel-text="t('Zrušit')"
               width="460px" centered destroy-on-close :mask-closable="false" @ok="save" @cancel="close">
        <p style="margin-bottom:12px">{{ t('Pokud za pracovní den (po–pá) v posledním týdnu nemáte žádný záznam, pošleme vám jednou týdně připomínku. Zadejte e-mailovou adresu; prázdná adresa = upozornění vypnuto.') }}</p>
        <a-form layout="vertical" @submit.prevent="save">
          <a-form-item :label="t('E-mailová adresa')">
            <a-input v-model:value="mail" type="email" autocomplete="email" :disabled="loading" placeholder="jmeno@firma.cz" />
          </a-form-item>
          <a-alert v-if="error" type="error" :message="error" show-icon />
          <input type="submit" hidden />
        </a-form>
      </a-modal>`,
    setup() {
      const mail = ref(''), saving = ref(false), loading = ref(false), error = ref('');
      watch(() => ui.notifyOpen, async (open) => {
        if (!open) return;
        error.value = ''; mail.value = ''; loading.value = true;
        try { const r = await post({ op: 'command', payload: { name: 'profile.notify.get', params: {} } }); mail.value = ((r.result || r).notify_email) || ''; }
        catch (e) { error.value = errText(e); } finally { loading.value = false; }
      });
      const close = () => { ui.notifyOpen = false; };
      const save = async () => {
        error.value = ''; saving.value = true;
        try {
          const v = mail.value.trim();
          await post({ op: 'command', payload: { name: 'profile.notify.set', params: { notify_email: v } } });
          message.success(v ? t('Upozornění uloženo') : t('Upozornění vypnuto'));
          close();
        } catch (e) { error.value = e.code === 'VALIDATION_ERROR' ? t('Neplatná e-mailová adresa.') : errText(e); }
        finally { saving.value = false; }
      };
      return { ui, mail, saving, loading, error, save, close, t };
    },
  };

  // ── Users (admin): list, create, change role / name / active, reset password, delete ─────────────────
  const ROLES = () => [
    { value: 'user', label: t('Člen týmu') },
    { value: 'user_costs', label: t('Člen týmu s náklady') },
    { value: 'admin', label: t('Administrátor') },
  ];
  const roleLabel = (r) => (ROLES().find((x) => x.value === r) || { label: r }).label;
  const UsersPage = {
    template: `
      <div>
        <div class="page-head">
          <h1>{{ t('Uživatelé') }}</h1>
          <span class="grow"></span>
          <a-button type="primary" @click="openUser()"><template #icon><span class="ms" style="font-size:18px">add</span></template>&nbsp;{{ t('Nový uživatel') }}</a-button>
        </div>
        <p class="muted" style="margin:0 0 12px">{{ t('Člen týmu: jen vlastní záznamy a hodiny. Člen týmu s náklady: navíc náklady vlastních hodin. Administrátor: všichni a všechny ceny.') }} {{ t('Změny role a deaktivace odhlásí uživatele po vypršení přístupového tokenu (do hodiny).') }}</p>
        <div class="card">
          <a-table :columns="columns" :data-source="rows" :pagination="false" size="middle" row-key="id" :loading="loading">
            <template #bodyCell="{ column, record }">
              <template v-if="column.key === 'display_name'">{{ record.display_name }}<a-tag v-if="record.id === me" style="margin-left:8px">{{ t('Vy') }}</a-tag></template>
              <template v-else-if="column.key === 'role'"><a-tag :color="record.role === 'admin' ? 'blue' : record.role === 'user_costs' ? 'gold' : ''">{{ roleLabel(record.role) }}</a-tag></template>
              <template v-else-if="column.key === 'is_active'"><a-tag :color="record.is_active ? 'green' : ''">{{ record.is_active ? t('Aktivní') : t('Neaktivní') }}</a-tag></template>
              <template v-else-if="column.key === 'actions'">
                <a-tooltip :title="t('Upravit')"><button class="icon-btn" style="width:34px;height:34px" @click="openUser(record)"><span class="ms" style="font-size:20px">edit</span></button></a-tooltip>
                <a-tooltip :title="t('Smazat')"><button class="icon-btn" style="width:34px;height:34px" :disabled="record.id === me" @click="remove(record)"><span class="ms" style="font-size:20px">delete</span></button></a-tooltip>
              </template>
            </template>
          </a-table>
        </div>
      </div>`,
    setup() {
      const rows = ref([]), loading = ref(false);
      const me = computed(() => (auth.user ? auth.user.id : null));
      const load = async () => {
        loading.value = true;
        try { rows.value = (await getMask('lookup.users')).map((u) => ({ ...u, is_active: !!Number(u.is_active) })); }
        catch (e) { message.error(errText(e)); } finally { loading.value = false; }
      };
      watch(() => ui.version, load);
      onMounted(load);
      const columns = computed(() => [
        { title: t('Jméno'), key: 'display_name' },
        { title: t('Přihlašovací jméno'), dataIndex: 'login', key: 'login' },
        { title: t('Role'), key: 'role' },
        { title: '', key: 'is_active', width: 120 },
        { title: '', key: 'actions', width: 100 },
      ]);
      const remove = (u) => Modal.confirm({
        title: t('Smazat uživatele?'), content: `${u.display_name} · ${u.login}`,
        okText: t('Smazat'), okType: 'danger', cancelText: t('Zrušit'), centered: true,
        async onOk() {
          try { await post({ op: 'command', payload: { name: 'users.delete', params: { id: u.id } } }); message.success(t('Uživatel smazán')); ui.version++; }
          catch (e) { message.error(e.code === 'HAS_WORKLOGS' ? t('Uživatel má záznamy, nelze ho smazat. Deaktivujte ho.') : errText(e)); }
        },
      });
      return { rows, loading, me, columns, roleLabel, openUser, remove, ui, t };
    },
  };

  const UserModal = {
    template: `
      <a-modal :open="ui.user.open" :title="editing ? t('Upravit uživatele') : t('Nový uživatel')" :confirm-loading="saving" :ok-text="t('Uložit')" :cancel-text="t('Zrušit')"
               width="460px" centered destroy-on-close :mask-closable="false" @ok="save" @cancel="close">
        <a-form layout="vertical" @submit.prevent="save">
          <a-form-item :label="t('Přihlašovací jméno')"><a-input v-model:value="form.login" :disabled="editing" autocomplete="off" /></a-form-item>
          <a-form-item :label="t('Jméno')"><a-input v-model:value="form.display_name" /></a-form-item>
          <a-form-item :label="t('Role')">
            <a-select v-model:value="form.role" :options="roleOptions" :disabled="isSelf" />
          </a-form-item>
          <a-form-item v-if="editing"><a-checkbox v-model:checked="form.is_active" :disabled="isSelf">{{ t('Aktivní') }}</a-checkbox></a-form-item>
          <a-form-item :label="editing ? t('Nové heslo (nechte prázdné, pokud se nemění)') : t('Heslo (min. 8 znaků)')"
                       :validate-status="tooShort ? 'error' : ''" :help="tooShort ? t('Heslo musí mít alespoň 8 znaků.') : ''">
            <a-input-password v-model:value="form.password" autocomplete="new-password" />
          </a-form-item>
          <a-alert v-if="error" type="error" :message="error" show-icon />
          <input type="submit" hidden />
        </a-form>
      </a-modal>`,
    setup() {
      const form = reactive({ login: '', display_name: '', role: 'user', is_active: true, password: '' });
      const saving = ref(false), error = ref('');
      const editing = computed(() => !!(ui.user.record && ui.user.record.id));
      const isSelf = computed(() => editing.value && auth.user && ui.user.record.id === auth.user.id);
      const roleOptions = computed(() => ROLES());
      const tooShort = computed(() => form.password !== '' && form.password.length < 8);
      watch(() => ui.user.open, (open) => {
        if (!open) return;
        error.value = '';
        const r = ui.user.record;
        Object.assign(form, r ? { login: r.login, display_name: r.display_name, role: r.role, is_active: !!r.is_active, password: '' }
                              : { login: '', display_name: '', role: 'user', is_active: true, password: '' });
      });
      const close = () => { ui.user.open = false; };
      const save = async () => {
        error.value = '';
        if (!editing.value && (!form.login.trim() || form.password.length < 8)) return (error.value = t('Vyplňte přihlašovací jméno a heslo (min. 8 znaků).'));
        if (form.password !== '' && form.password.length < 8) return (error.value = t('Heslo musí mít alespoň 8 znaků.'));
        saving.value = true;
        try {
          if (editing.value) {
            await post({ op: 'command', payload: { name: 'users.update', params: { id: ui.user.record.id, display_name: form.display_name, role: form.role, is_active: form.is_active } } });
            if (form.password) await post({ op: 'auth.admin.change-password', payload: { email: form.login, new_password: form.password } });
            message.success(t('Uživatel uložen'));
          } else {
            await post({ op: 'command', payload: { name: 'users.create', params: { login: form.login.trim(), display_name: form.display_name, role: form.role, password: form.password } } });
            message.success(t('Uživatel vytvořen'));
          }
          ui.version++; close();
        } catch (e) { error.value = errText(e); } finally { saving.value = false; }
      };
      return { ui, t, form, saving, error, editing, isSelf, roleOptions, tooShort, save, close };
    },
  };

  // ── Trackers (admin): where issues live, link template, default tracker ────
  const TrackersPage = {
    template: `
      <div>
        <div class="page-head">
          <h1>{{ t('Trackery') }}</h1>
          <span class="grow"></span>
          <a-button type="primary" @click="openEdit()"><template #icon><span class="ms" style="font-size:18px">add</span></template>&nbsp;{{ t('Nový tracker') }}</a-button>
        </div>
        <p class="muted" style="margin:0 0 4px">{{ t('Nové úkoly se zakládají ve výchozím trackeru a odkazy vedou do něj. Přepnutí se týká všech uživatelů.') }}</p>
        <p class="muted" style="margin:0 0 12px">{{ t('Šablona odkazu: {base} = základní URL, {key} = klíč úkolu. Prázdná = {base}/browse/{key}.') }}</p>
        <div class="card">
          <a-table :columns="columns" :data-source="rows" :pagination="false" size="middle" row-key="id" :loading="loading">
            <template #bodyCell="{ column, record }">
              <template v-if="column.key === 'name'">{{ record.name }}<a-tag v-if="record.is_default" color="green" style="margin-left:8px">{{ t('Výchozí') }}</a-tag></template>
              <template v-else-if="column.key === 'actions'">
                <a-button v-if="!record.is_default" size="small" @click="askActivate(record)">{{ t('Nastavit jako výchozí') }}</a-button>
                <a-tooltip :title="t('Upravit')"><button class="icon-btn" style="width:34px;height:34px" @click="openEdit(record)"><span class="ms" style="font-size:20px">edit</span></button></a-tooltip>
              </template>
            </template>
          </a-table>
        </div>

        <a-modal :open="edit.open" :title="edit.id ? t('Upravit tracker') : t('Nový tracker')" :confirm-loading="saving" :ok-text="t('Uložit')" :cancel-text="t('Zrušit')"
                 width="480px" centered :mask-closable="false" @ok="save" @cancel="edit.open = false">
          <a-form layout="vertical" @submit.prevent="save">
            <a-form-item :label="t('Název')"><a-input v-model:value="edit.name" /></a-form-item>
            <a-form-item :label="t('Typ')"><a-input v-model:value="edit.type" placeholder="jira / aps-tracker" /></a-form-item>
            <a-form-item :label="t('Základní URL')"><a-input v-model:value="edit.base_url" placeholder="https://tracker.androsoft.cz" /></a-form-item>
            <a-form-item :label="t('Šablona odkazu')"><a-input v-model:value="edit.url_template" placeholder="{base}/#/issue/{key}" /></a-form-item>
            <input type="submit" hidden />
          </a-form>
        </a-modal>

        <a-modal :open="act.open" :title="t('Přepnout výchozí tracker?')" :confirm-loading="saving" :ok-text="t('Nastavit jako výchozí')" :cancel-text="t('Zrušit')"
                 width="480px" centered :mask-closable="false" @ok="activate" @cancel="act.open = false">
          <p><b>{{ act.name }}</b></p>
          <a-checkbox v-model:checked="act.repoint">{{ t('Přesunout i stávající úkoly (klíče jsou ve všech trackerech stejné; záznamy duplicit se sloučí)') }}</a-checkbox>
        </a-modal>
      </div>`,
    setup() {
      const rows = ref([]), loading = ref(false), saving = ref(false);
      const edit = reactive({ open: false, id: null, name: '', type: '', base_url: '', url_template: '' });
      const act = reactive({ open: false, id: null, name: '', repoint: true });
      const load = async () => {
        loading.value = true;
        try { rows.value = (await getTable('issue_trackers?$top=50')).map((x) => ({ ...x, is_default: !!Number(x.is_default) })); }
        catch (e) { message.error(errText(e)); } finally { loading.value = false; }
      };
      watch(() => ui.version, load);
      onMounted(load);
      const columns = computed(() => [
        { title: t('Název'), key: 'name' }, { title: t('Typ'), dataIndex: 'type', key: 'type' },
        { title: t('Základní URL'), dataIndex: 'base_url', key: 'base_url' }, { title: t('Šablona odkazu'), dataIndex: 'url_template', key: 'url_template' },
        { title: '', key: 'actions', width: 230 },
      ]);
      const openEdit = (r = null) => Object.assign(edit, { open: true, id: r ? r.id : null, name: r ? r.name : '', type: r ? r.type : 'other',
        base_url: r ? r.base_url || '' : '', url_template: r ? r.url_template || '' : '' });
      const save = async () => {
        if (!edit.name.trim()) return message.warning(t('Název je povinný.'));
        saving.value = true;
        try {
          const data = { name: edit.name.trim(), type: edit.type.trim() || 'other', base_url: edit.base_url.trim() || null, url_template: edit.url_template.trim() || null };
          await mutate([edit.id ? { table: 'issue_trackers', action: 'update', filter: { id: edit.id }, data } : { table: 'issue_trackers', action: 'insert', data }]);
          message.success(t('Tracker uložen')); edit.open = false; lookups.loaded = false; ui.version++;
        } catch (e) { message.error(errText(e)); } finally { saving.value = false; }
      };
      const askActivate = (r) => Object.assign(act, { open: true, id: r.id, name: r.name, repoint: true });
      const activate = async () => {
        saving.value = true;
        try {
          const r = await post({ op: 'command', payload: { name: 'trackers.activate', params: { id: act.id, repoint: act.repoint } } });
          const res = r.result || r;
          message.success(`${t('Výchozí tracker nastaven')}${act.repoint ? ` · ${t('Přesunuto úkolů')}: ${res.issues_moved ?? 0}, ${t('sloučeno')}: ${res.issues_merged ?? 0}` : ''}`);
          act.open = false; lookups.loaded = false; ui.version++;
        } catch (e) { message.error(errText(e)); } finally { saving.value = false; }
      };
      return { rows, loading, saving, edit, act, columns, openEdit, save, askActivate, activate, t };
    },
  };

  // ── Documentation pages (MCP, API) ─────────────────────────────────────────
  const apiUrl = () => new URL(API, location.href).href;
  const DocPage = {
    props: { kind: String },
    template: `
      <div class="doc">
        <div class="page-head"><h1>{{ c.title }}</h1></div>
        <p class="lead" v-html="inline(c.lead)"></p>
        <div class="toc"><a v-for="s in c.sections" :key="s.id" @click="goto(s.id)">{{ s.h }}</a></div>
        <template v-for="s in c.sections" :key="s.id">
          <h2 :id="kind + '-' + s.id">{{ s.h }}</h2>
          <template v-for="(b, i) in s.blocks" :key="i">
            <p v-if="b.t === 'p'" v-html="inline(b.x)"></p>
            <h3 v-else-if="b.t === 'h3'">{{ b.x }}</h3>
            <ul v-else-if="b.t === 'ul'"><li v-for="(it, j) in b.items" :key="j" v-html="inline(it)"></li></ul>
            <div v-else-if="b.t === 'note'" class="note" :class="b.kind" v-html="inline(b.x)"></div>
            <div v-else-if="b.t === 'code'" class="codeblock">
              <div class="cb-head"><span>{{ b.title }}</span>
                <button class="copy-btn" @click="copy(b.ref)"><span class="ms" style="font-size:16px">content_copy</span>{{ t('Kopírovat') }}</button></div>
              <pre>{{ code(b.ref) }}</pre>
            </div>
            <table v-else-if="b.t === 'table'">
              <thead><tr><th v-for="(h, k) in b.head" :key="k">{{ h }}</th></tr></thead>
              <tbody><tr v-for="(r, ri) in b.rows" :key="ri"><td v-for="(cell, ci) in r" :key="ci" v-html="inline(cell)"></td></tr></tbody>
            </table>
          </template>
        </template>
      </div>`,
    setup(props) {
      const c = computed(() => window.WL_DOCS[props.kind][lang.value]);
      const fill = (s) => s.split('{API}').join(apiUrl()).split('{MCP}').join(apiUrl() + '?mcp').split('{LOGIN}').join((auth.user && auth.user.login) || 'your.login');
      const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const inline = (s) => esc(fill(s)).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
      const code = (ref) => fill(window.WL_DOCS.code[ref]);
      const copy = async (ref) => {
        const text = code(ref);
        try { await navigator.clipboard.writeText(text); }
        catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
        message.success(t('Zkopírováno'));
      };
      const goto = (id) => { const el = document.getElementById(props.kind + '-' + id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      return { c, inline, code, copy, goto };
    },
  };

  // ── Shell + root ───────────────────────────────────────────────────────────
  const PAGES = ['dashboard', 'worklogs', 'summary', 'rates', 'users', 'trackers', 'mcp', 'api'];
  const Shell = {
    components: { Brand, QuickAdd, DashboardPage, WorklogsPage, SummaryPage, RatesPage, UsersPage, TrackersPage, WorklogModal, RateModal, UserModal, PasswordModal, NotifyModal, DocPage },
    template: `
      <div class="shell">
        <div class="body">
          <div class="sidebar" :class="{ collapsed: ui.collapsed }">
            <div class="side-head">
              <div @click="ui.collapsed && toggleSidebar()" :title="ui.collapsed ? t('Rozbalit menu') : ''" style="min-width:0"><Brand sub /></div>
              <button class="icon-btn side-toggle" @click="toggleSidebar" :title="t('Sbalit menu')"><span class="ms">keyboard_double_arrow_left</span></button>
            </div>
            <button class="fab" @click="openModal()" :title="t('Nový záznam')"><span class="plus"><span class="ms">add</span></span><span class="label">{{ t('Nový záznam') }}</span></button>
            <div class="nav-item" :class="{ active: page === 'dashboard' }" @click="go('dashboard')"><span class="ms">dashboard</span><span class="label">{{ t('Přehled') }}</span></div>
            <div class="nav-item" :class="{ active: page === 'worklogs' }" @click="go('worklogs')"><span class="ms">table_rows</span><span class="label">{{ t('Záznamy') }}</span></div>
            <div class="nav-item" :class="{ active: page === 'summary' }" @click="go('summary')"><span class="ms">calendar_view_month</span><span class="label">{{ t('Sumář') }}</span></div>
            <div v-if="admin" class="nav-item" :class="{ active: page === 'rates' }" @click="go('rates')"><span class="ms">payments</span><span class="label">{{ t('Sazby') }}</span></div>
            <div v-if="admin" class="nav-item" :class="{ active: page === 'users' }" @click="go('users')"><span class="ms">group</span><span class="label">{{ t('Uživatelé') }}</span></div>
            <div v-if="admin" class="nav-item" :class="{ active: page === 'trackers' }" @click="go('trackers')"><span class="ms">link</span><span class="label">{{ t('Trackery') }}</span></div>
            <div class="nav-sep"></div>
            <div class="nav-item" :class="{ active: page === 'mcp' }" @click="go('mcp')"><span class="ms">hub</span><span class="label">MCP</span></div>
            <div class="nav-item" :class="{ active: page === 'api' }" @click="go('api')"><span class="ms">api</span><span class="label">API</span></div>
            <div class="sidebar-spacer"></div>
            <a-dropdown placement="topLeft" :trigger="['click']">
              <div class="profile" :title="user.name">
                <div class="avatar">{{ initials(user.name) }}</div>
                <div class="who"><b>{{ user.name }}</b><span>{{ user.role === 'admin' ? t('Administrátor') : user.role === 'user_costs' ? t('Člen týmu s náklady') : t('Člen týmu') }}</span></div>
                <span class="ms chev">unfold_more</span>
              </div>
              <template #overlay>
                <a-menu :selectable="false">
                  <a-menu-item key="password" @click="ui.pwOpen = true"><span class="ms" style="font-size:18px">lock</span>&nbsp; {{ t('Změnit heslo') }}</a-menu-item>
                  <a-menu-item key="notify" @click="ui.notifyOpen = true"><span class="ms" style="font-size:18px">notifications</span>&nbsp; {{ t('Upozornění e-mailem') }}</a-menu-item>
                  <a-menu-item key="lang" @click="toggleLang"><span class="ms" style="font-size:18px">translate</span>&nbsp; {{ lang === 'cs' ? 'English' : 'Čeština' }}</a-menu-item>
                  <a-menu-item key="logout" @click="doLogout"><span class="ms" style="font-size:18px">logout</span>&nbsp; {{ t('Odhlásit se') }}</a-menu-item>
                </a-menu>
              </template>
            </a-dropdown>
          </div>
          <div class="content">
            <QuickAdd v-if="page === 'dashboard' || page === 'worklogs'" />
            <DashboardPage v-if="page === 'dashboard'" />
            <WorklogsPage v-else-if="page === 'worklogs'" />
            <SummaryPage v-else-if="page === 'summary'" />
            <RatesPage v-else-if="page === 'rates'" />
            <UsersPage v-else-if="page === 'users'" />
            <TrackersPage v-else-if="page === 'trackers'" />
            <DocPage v-else :kind="page" :key="page" />
          </div>
        </div>
        <WorklogModal />
        <RateModal />
        <UserModal />
        <PasswordModal />
        <NotifyModal />
      </div>`,
    props: { page: String },
    setup() {
      const user = computed(() => auth.user);
      const go = (p) => { location.hash = '#/' + p; };
      const toggleSidebar = () => { ui.collapsed = !ui.collapsed; localStorage.setItem('wl_sidebar', ui.collapsed ? 'closed' : 'open'); };
      return { ui, user, admin: computed(() => isAdmin()), go, initials, openModal, toggleSidebar, theme, lang, toggleLang, doLogout: () => logout(true) };
    },
  };

  const Root = {
    components: { LoginPage, Shell },
    template: `
      <a-config-provider :locale="locale" :theme="antTheme">
        <LoginPage v-if="route === 'login' || !auth.user" />
        <Shell v-else :page="route" :key="auth.user.id" />
      </a-config-provider>`,
    setup() {
      const parse = () => (location.hash.replace(/^#\//, '').split('?')[0] || 'dashboard');
      const route = ref(parse());
      window.addEventListener('hashchange', () => { route.value = parse(); });
      loadUser();
      watch(() => auth.user, (u) => {
        if (!u) { if (route.value !== 'login') location.hash = '#/login'; }
        else {
          if (!PAGES.includes(route.value) || ((route.value === 'rates' || route.value === 'users' || route.value === 'trackers') && u.role !== 'admin')) location.hash = '#/dashboard';
          consumeDeepLink();
        }
      }, { immediate: true });
      // admin-only page: send everyone else back to the overview, also when the URL is typed by hand
      watch(route, (r) => { if (auth.user && (r === 'rates' || r === 'users' || r === 'trackers') && auth.user.role !== 'admin') location.hash = '#/dashboard'; });
      const locale = computed(() => (lang.value === 'cs' ? csLocale : undefined));
      const antTheme = computed(() => {
        const dark = theme.value === 'dark';
        return {
          algorithm: dark ? antd.theme.darkAlgorithm : antd.theme.defaultAlgorithm,
          token: {
            colorPrimary: dark ? '#8ab4f8' : '#1a73e8', borderRadius: 8, fontFamily: 'Roboto, Arial, sans-serif',
            colorBgBase: dark ? '#1f2226' : '#ffffff', colorTextBase: dark ? '#e8eaed' : '#202124',
          },
        };
      });
      return { route, auth, locale, antTheme };
    },
  };

  const app = createApp(Root);
  app.config.globalProperties.t = t;
  app.use(antd).mount('#app');
})();
