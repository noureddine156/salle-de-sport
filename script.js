'use strict';

const STORAGE_KEY = 'fittrack-workouts';
const SETTINGS_KEY = 'fittrack-settings';
const THEME_KEY = 'fittrack-theme';

const activityIcons = {
  Course: '🏃',
  Musculation: '🏋️',
  Vélo: '🚲',
  Marche: '🚶',
  Yoga: '🧘',
  Natation: '🏊',
  Autre: '✦'
};

let workouts = loadJson(STORAGE_KEY, []);
let settings = loadJson(SETTINGS_KEY, {
  name: '',
  activity: 'Course',
  calorieGoal: 500,
  minuteGoal: 150
});

function loadJson(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    return fallback;
  }
}

function saveJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function formatDate(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(date);
}

function toLocalDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function startOfWeek(date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  const day = result.getDay();
  result.setDate(result.getDate() - (day === 0 ? 6 : day - 1));
  return result;
}

function isSameOrAfter(dateString, fromDate) {
  return new Date(`${dateString}T00:00:00`) >= fromDate;
}

function totalsForPeriod(predicate) {
  return workouts
    .filter(workout => predicate(workout.date))
    .reduce((totals, workout) => {
      totals.minutes += Number(workout.duration);
      totals.calories += Number(workout.calories);
      totals.sessions += 1;
      return totals;
    }, { minutes: 0, calories: 0, sessions: 0 });
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => toast.classList.remove('show'), 2600);
}

function openPage(pageName) {
  document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
  document.querySelectorAll('.nav-link[data-page]').forEach(link => link.classList.remove('active'));

  const page = document.getElementById(`page-${pageName}`);
  const navLink = document.querySelector(`.nav-link[data-page="${pageName}"]`);
  if (page) page.classList.add('active');
  if (navLink) navLink.classList.add('active');

  const names = {
    dashboard: 'Tableau de bord',
    workouts: 'Entraînements',
    goals: 'Mes objectifs',
    history: 'Historique',
    profile: 'Mon profil'
  };
  document.getElementById('pageCrumb').textContent = names[pageName] || '';
  document.getElementById('sidebar').classList.remove('open');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateProfile() {
  const name = settings.name || 'Utilisateur';
  const initial = name.charAt(0).toUpperCase();

  document.getElementById('welcomeName').textContent = settings.name || 'Champion';
  document.getElementById('sideName').textContent = name;
  document.getElementById('profileDisplayName').textContent = name;
  document.getElementById('sideAvatar').textContent = initial;
  document.getElementById('topAvatar').textContent = initial;
  document.getElementById('profileAvatar').textContent = initial;
  document.getElementById('profileName').value = settings.name || '';
  document.getElementById('profileActivity').value = settings.activity || 'Course';
  document.getElementById('calorieGoalInput').value = settings.calorieGoal;
  document.getElementById('minuteGoalInput').value = settings.minuteGoal;
}

function renderDashboard() {
  const total = totalsForPeriod(() => true);
  const today = toLocalDateString(new Date());
  const todayTotals = totalsForPeriod(date => date === today);
  const weekStart = startOfWeek(new Date());
  const weekTotals = totalsForPeriod(date => isSameOrAfter(date, weekStart));

  document.getElementById('dashCalories').textContent = total.calories.toLocaleString('fr-FR');
  document.getElementById('dashMinutes').textContent = weekTotals.minutes.toLocaleString('fr-FR');
  document.getElementById('dashSessions').textContent = total.sessions.toLocaleString('fr-FR');

  const caloriePercent = settings.calorieGoal > 0
    ? Math.min(100, Math.round((todayTotals.calories / settings.calorieGoal) * 100))
    : 0;
  document.getElementById('goalPercent').textContent = `${caloriePercent}%`;
  document.getElementById('goalBurned').textContent = todayTotals.calories.toLocaleString('fr-FR');
  document.getElementById('goalTarget').textContent = settings.calorieGoal.toLocaleString('fr-FR');
  document.getElementById('goalRing').style.background =
    `conic-gradient(var(--purple) ${caloriePercent * 3.6}deg, #eeeaf8 0deg)`;

  const sorted = [...workouts].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const chartData = [];
  for (let index = 6; index >= 0; index -= 1) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - index);
    const dateString = toLocalDateString(date);
    chartData.push({
      date: dateString,
      calories: totalsForPeriod(value => value === dateString).calories
    });
  }

  const maxCalories = Math.max(600, ...chartData.map(item => item.calories));
  document.getElementById('weeklyChart').innerHTML = chartData.map(item => {
    const height = item.calories === 0 ? 2 : Math.round((item.calories / maxCalories) * 100);
    const isToday = item.date === today;
    return `<div class="bar-column${isToday ? ' today' : ''}" title="${item.calories} kcal">
      <i style="height:${height}%"></i>
    </div>`;
  }).join('');

  document.querySelectorAll('.chart-x span').forEach((label, index) => {
    const date = new Date(chartData[index].date + 'T00:00:00');
    label.textContent = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' }).format(date).replace('.', '');
  });

  const recentRows = document.getElementById('recentRows');
  if (sorted.length === 0) {
    recentRows.innerHTML = '<tr class="empty-row"><td colspan="5">Aucun entraînement pour le moment. Ajoute ta première séance !</td></tr>';
  } else {
    recentRows.innerHTML = sorted.slice(0, 5).map(workout => `
      <tr>
        <td><div class="activity-cell"><span class="activity-emoji">${activityIcons[workout.activity] || '✦'}</span>${escapeHtml(workout.activity)}</div></td>
        <td>${formatDate(workout.date)}</td>
        <td>${workout.duration} min</td>
        <td>${workout.calories} kcal</td>
        <td><span class="status-pill">Terminé</span></td>
      </tr>
    `).join('');
  }
}

function renderGoals() {
  const today = toLocalDateString(new Date());
  const todayTotals = totalsForPeriod(date => date === today);
  const weekStart = startOfWeek(new Date());
  const weekTotals = totalsForPeriod(date => isSameOrAfter(date, weekStart));

  const caloriePercent = settings.calorieGoal > 0
    ? Math.min(100, Math.round((todayTotals.calories / settings.calorieGoal) * 100))
    : 0;
  const minutePercent = settings.minuteGoal > 0
    ? Math.min(100, Math.round((weekTotals.minutes / settings.minuteGoal) * 100))
    : 0;

  document.getElementById('calorieProgress').style.width = `${caloriePercent}%`;
  document.getElementById('minuteProgress').style.width = `${minutePercent}%`;
  document.getElementById('calorieProgressText').textContent = `${caloriePercent}% atteint aujourd'hui`;
  document.getElementById('minuteProgressText').textContent = `${minutePercent}% atteint cette semaine`;
}

function renderWorkouts() {
  const search = document.getElementById('workoutSearch').value.trim().toLowerCase();
  const filter = document.getElementById('workoutFilter').value;
  const filtered = [...workouts]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    .filter(workout => {
      const matchesSearch = workout.activity.toLowerCase().includes(search)
        || (workout.note || '').toLowerCase().includes(search);
      return matchesSearch && (filter === 'all' || workout.activity === filter);
    });

  const list = document.getElementById('workoutList');
  if (filtered.length === 0) {
    list.innerHTML = '<div class="panel empty-row">Aucune séance ne correspond à ta recherche.</div>';
    return;
  }

  list.innerHTML = filtered.map(workout => `
    <article class="workout-item">
      <div class="workout-emoji">${activityIcons[workout.activity] || '✦'}</div>
      <div class="workout-info">
        <strong>${escapeHtml(workout.activity)}</strong>
        <small>${formatDate(workout.date)}${workout.note ? ` — ${escapeHtml(workout.note)}` : ''}</small>
      </div>
      <div class="workout-metrics"><strong>${workout.duration} min</strong><small>${workout.calories} kcal</small></div>
      <button class="delete-button" type="button" data-delete-workout="${workout.id}" aria-label="Supprimer ${escapeHtml(workout.activity)}">×</button>
    </article>
  `).join('');
}

function renderHistory() {
  const sorted = [...workouts].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const total = totalsForPeriod(() => true);

  document.getElementById('historySessions').textContent = total.sessions;
  document.getElementById('historyCalories').textContent = `${total.calories.toLocaleString('fr-FR')} kcal`;
  document.getElementById('historyMinutes').textContent = `${total.minutes.toLocaleString('fr-FR')} min`;
  document.getElementById('historyCount').textContent =
    `${total.sessions} séance${total.sessions > 1 ? 's' : ''}`;

  const rows = document.getElementById('historyRows');
  if (sorted.length === 0) {
    rows.innerHTML = '<tr class="empty-row"><td colspan="5">Ton historique est vide.</td></tr>';
  } else {
    rows.innerHTML = sorted.map(workout => `
      <tr>
        <td><div class="activity-cell"><span class="activity-emoji">${activityIcons[workout.activity] || '✦'}</span>${escapeHtml(workout.activity)}</div></td>
        <td>${formatDate(workout.date)}</td>
        <td>${workout.duration} min</td>
        <td>${workout.calories} kcal</td>
        <td><button class="delete-button" type="button" data-delete-workout="${workout.id}" aria-label="Supprimer ${escapeHtml(workout.activity)}">×</button></td>
      </tr>
    `).join('');
  }
}

function renderAll() {
  updateProfile();
  renderDashboard();
  renderWorkouts();
  renderGoals();
  renderHistory();
}

function openModal() {
  const backdrop = document.getElementById('workoutModal');
  backdrop.classList.add('open');
  backdrop.setAttribute('aria-hidden', 'false');
  document.getElementById('workoutDate').value = toLocalDateString(new Date());
  document.getElementById('activityType').value = settings.activity || '';
  document.getElementById('formError').textContent = '';
  document.getElementById('activityType').focus();
}

function closeModal() {
  const backdrop = document.getElementById('workoutModal');
  backdrop.classList.remove('open');
  backdrop.setAttribute('aria-hidden', 'true');
  document.getElementById('workoutForm').reset();
  document.getElementById('formError').textContent = '';
}

function deleteWorkout(id) {
  if (!window.confirm('Supprimer cette séance ?')) return;
  workouts = workouts.filter(workout => workout.id !== id);
  saveJson(STORAGE_KEY, workouts);
  renderAll();
  showToast('Séance supprimée');
}

function exportCsv() {
  if (workouts.length === 0) {
    showToast('Aucune séance à exporter');
    return;
  }

  const rows = [
    ['Activité', 'Date', 'Durée (minutes)', 'Calories (kcal)', 'Note'],
    ...[...workouts].sort((a, b) => b.date.localeCompare(a.date)).map(workout => [
      workout.activity,
      workout.date,
      workout.duration,
      workout.calories,
      workout.note || ''
    ])
  ];
  const csv = rows.map(row => row.map(value =>
    `"${String(value).replaceAll('"', '""')}"`
  ).join(',')).join('\r\n');

  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'fittrack-historique.csv';
  link.click();
  URL.revokeObjectURL(link.href);
  showToast('Historique exporté');
}

document.querySelectorAll('.nav-link[data-page]').forEach(link => {
  link.addEventListener('click', () => openPage(link.dataset.page));
});

document.querySelectorAll('[data-page-link]').forEach(link => {
  link.addEventListener('click', () => openPage(link.dataset.pageLink));
});

document.querySelectorAll('[data-open-workout]').forEach(button => {
  button.addEventListener('click', openModal);
});

document.getElementById('closeModal').addEventListener('click', closeModal);
document.getElementById('cancelModal').addEventListener('click', closeModal);
document.getElementById('workoutModal').addEventListener('click', event => {
  if (event.target === event.currentTarget) closeModal();
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeModal();
});

document.getElementById('workoutForm').addEventListener('submit', event => {
  event.preventDefault();

  const activity = document.getElementById('activityType').value;
  const duration = Number(document.getElementById('workoutDuration').value);
  const calories = Number(document.getElementById('workoutCalories').value);
  const date = document.getElementById('workoutDate').value;
  const note = document.getElementById('workoutNote').value.trim();
  const error = document.getElementById('formError');

  if (!activity || !date || duration < 1 || calories < 1) {
    error.textContent = 'Veuillez remplir tous les champs obligatoires avec des valeurs valides.';
    return;
  }

  workouts.push({
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    activity,
    duration,
    calories,
    date,
    note,
    createdAt: Date.now()
  });
  saveJson(STORAGE_KEY, workouts);
  closeModal();
  renderAll();
  openPage('dashboard');
  showToast('Séance enregistrée');
});

document.getElementById('workoutList').addEventListener('click', event => {
  const button = event.target.closest('[data-delete-workout]');
  if (button) deleteWorkout(button.dataset.deleteWorkout);
});

document.getElementById('historyRows').addEventListener('click', event => {
  const button = event.target.closest('[data-delete-workout]');
  if (button) deleteWorkout(button.dataset.deleteWorkout);
});

document.getElementById('workoutSearch').addEventListener('input', renderWorkouts);
document.getElementById('workoutFilter').addEventListener('change', renderWorkouts);

document.getElementById('saveCalorieGoal').addEventListener('click', () => {
  const value = Number(document.getElementById('calorieGoalInput').value);
  if (value < 50 || value > 10000) {
    showToast('Objectif calories : entre 50 et 10 000 kcal');
    return;
  }
  settings.calorieGoal = value;
  saveJson(SETTINGS_KEY, settings);
  renderAll();
  showToast('Objectif calories enregistré');
});

document.getElementById('saveMinuteGoal').addEventListener('click', () => {
  const value = Number(document.getElementById('minuteGoalInput').value);
  if (value < 10 || value > 2000) {
    showToast('Objectif activité : entre 10 et 2 000 minutes');
    return;
  }
  settings.minuteGoal = value;
  saveJson(SETTINGS_KEY, settings);
  renderAll();
  showToast('Objectif hebdomadaire enregistré');
});

document.getElementById('profileForm').addEventListener('submit', event => {
  event.preventDefault();
  const name = document.getElementById('profileName').value.trim();
  if (!name) return;

  settings.name = name;
  settings.activity = document.getElementById('profileActivity').value;
  saveJson(SETTINGS_KEY, settings);
  updateProfile();
  showToast('Profil enregistré');
});

document.getElementById('exportCsv').addEventListener('click', exportCsv);

document.getElementById('mobileMenu').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});

document.addEventListener('click', event => {
  const sidebar = document.getElementById('sidebar');
  if (window.innerWidth > 760 || !sidebar.classList.contains('open')) return;
  if (!sidebar.contains(event.target) && !event.target.closest('#mobileMenu')) {
    sidebar.classList.remove('open');
  }
});

const savedTheme = localStorage.getItem(THEME_KEY);
if (savedTheme === 'dark') document.body.classList.add('dark');

document.getElementById('themeToggle').addEventListener('click', () => {
  document.body.classList.toggle('dark');
  const isDark = document.body.classList.contains('dark');
  localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
  document.getElementById('themeToggle').textContent = isDark ? '☾' : '☼';
});

document.getElementById('themeToggle').textContent =
  document.body.classList.contains('dark') ? '☾' : '☼';

document.getElementById('todayLabel').textContent =
  new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  }).format(new Date());

renderAll();
