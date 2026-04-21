
    const API = 'https://www.themealdb.com/api/json/v1/1';
    let allMeals = [];
    let currentMode = 'name';
    let ingredients = [];
    let favorites = JSON.parse(localStorage.getItem('rf_favorites') || '[]');
    let currentModalMeal = null;

    async function loadCategories() {
      try {
        const r = await fetch(`${API}/categories.php`);
        const d = await r.json();
        const sel = document.getElementById('categorySelect');
        sel.innerHTML = '<option value="">Select a category...</option>';
        d.categories.forEach(c => {
          sel.innerHTML += `<option value="${c.strCategory}">${c.strCategory}</option>`;
        });
      } catch (e) { console.error(e); }
    }

    function switchTab(tab) {
      currentMode = tab;
      document.querySelectorAll('.search-panel').forEach(p => p.classList.add('hidden'));
      document.getElementById(`panel-${tab}`).classList.remove('hidden');
      document.querySelectorAll('[id^=tab-]').forEach(t => t.classList.remove('tab-active'));
      const activeTab = document.getElementById(`tab-${tab}`);
      activeTab.classList.add('tab-active');
    }

    function addIngredient() {
      const input = document.getElementById('ingredientInput');
      const val = input.value.trim().toLowerCase();
      if (!val || ingredients.includes(val)) { input.value = ''; return; }
      ingredients.push(val);
      input.value = '';
      renderIngredientTags();
    }

    function renderIngredientTags() {
      const c = document.getElementById('ingredientTags');
      c.innerHTML = ingredients.map(i => `
        <span class="ingredient-badge flex items-center gap-1 bg-orange-100 text-orange-700 text-xs px-3 py-1.5 rounded-full">
          ${i}
          <button onclick="removeIngredient('${i}')" class="ml-1 text-orange-400 hover:text-orange-700 font-bold leading-none">✕</button>
        </span>`).join('');
    }

    function removeIngredient(name) {
      ingredients = ingredients.filter(i => i !== name);
      renderIngredientTags();
    }

    function showLoading() {
      document.getElementById('emptyState').classList.add('hidden');
      document.getElementById('noResults').classList.add('hidden');
      document.getElementById('resultsGrid').classList.add('hidden');
      document.getElementById('filterBar').classList.add('hidden');
      document.getElementById('loadingState').classList.remove('hidden');
    }

    function showResults(meals) {
      document.getElementById('loadingState').classList.add('hidden');
      document.getElementById('emptyState').classList.add('hidden');
      if (!meals || meals.length === 0) {
        document.getElementById('noResults').classList.remove('hidden');
        document.getElementById('filterBar').classList.add('hidden');
        return;
      }
      allMeals = meals;
      document.getElementById('filterBar').classList.remove('hidden');
      document.getElementById('noResults').classList.add('hidden');
      document.getElementById('resultsGrid').classList.remove('hidden');
      document.getElementById('resultCount').textContent = `${meals.length} recipe${meals.length > 1 ? 's' : ''} found`;
      renderGrid(meals);
    }

    function renderGrid(meals) {
      document.getElementById('resultsGrid').innerHTML = meals.map(m => `
        <div onclick="openRecipe('${m.idMeal}')" class="card-hover bg-white rounded-2xl overflow-hidden border border-gray-100 cursor-pointer group">
          <div class="relative overflow-hidden">
            <img src="${m.strMealThumb}/preview" alt="${m.strMeal}" class="w-full h-40 object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" />
            <button onclick="event.stopPropagation(); quickFavorite('${m.idMeal}', '${encodeURIComponent(m.strMeal)}', '${m.strMealThumb}')" class="absolute top-2 right-2 w-8 h-8 bg-white/90 hover:bg-white rounded-full flex items-center justify-center text-sm shadow transition-all hover:scale-110 fav-card-btn" data-id="${m.idMeal}">
              ${isFavorite(m.idMeal) ? '❤️' : '🤍'}
            </button>
            ${m.strCategory ? `<span class="absolute bottom-2 left-2 bg-black/50 text-white text-xs px-2 py-0.5 rounded-full">${m.strCategory}</span>` : ''}
          </div>
          <div class="p-3">
            <h3 class="font-semibold text-gray-900 text-sm leading-tight line-clamp-2 group-hover:text-orange-500 transition-colors">${m.strMeal}</h3>
            ${m.strArea ? `<p class="text-xs text-gray-400 mt-0.5">${m.strArea} cuisine</p>` : ''}
          </div>
        </div>`).join('');
    }

    async function searchByName() {
      const q = document.getElementById('nameInput').value.trim();
      if (!q) return;
      showLoading();
      const r = await fetch(`${API}/search.php?s=${encodeURIComponent(q)}`);
      const d = await r.json();
      showResults(d.meals);
    }

    async function searchByIngredients() {
      if (ingredients.length === 0) { showToast('Add at least one ingredient'); return; }
      showLoading();
      try {
        const results = await Promise.all(ingredients.map(i =>
          fetch(`${API}/filter.php?i=${encodeURIComponent(i)}`).then(r => r.json())
        ));
        let sets = results.map(r => new Set((r.meals || []).map(m => m.idMeal)));
        const intersection = [...sets[0]].filter(id => sets.every(s => s.has(id)));
        const allMealMaps = {};
        results.forEach(r => (r.meals || []).forEach(m => allMealMaps[m.idMeal] = m));
        const meals = intersection.map(id => allMealMaps[id]);
        showResults(meals.length ? meals : null);
      } catch (e) { showResults(null); }
    }

    async function searchByCategory() {
      const cat = document.getElementById('categorySelect').value;
      if (!cat) { showToast('Please select a category'); return; }
      showLoading();
      const r = await fetch(`${API}/filter.php?c=${encodeURIComponent(cat)}`);
      const d = await r.json();
      showResults(d.meals);
    }

    function quickSearch(term) {
      switchTab('name');
      document.getElementById('nameInput').value = term;
      searchByName();
    }

    function sortResults() {
      const mode = document.getElementById('sortSelect').value;
      let sorted = [...allMeals];
      if (mode === 'az') sorted.sort((a, b) => a.strMeal.localeCompare(b.strMeal));
      else if (mode === 'za') sorted.sort((a, b) => b.strMeal.localeCompare(a.strMeal));
      renderGrid(sorted);
    }

    function clearResults() {
      allMeals = [];
      document.getElementById('resultsGrid').innerHTML = '';
      document.getElementById('filterBar').classList.add('hidden');
      document.getElementById('emptyState').classList.remove('hidden');
      document.getElementById('nameInput').value = '';
    }

    async function openRecipe(id) {
      const r = await fetch(`${API}/lookup.php?i=${id}`);
      const d = await r.json();
      const m = d.meals[0];
      currentModalMeal = m;

      document.getElementById('modalImg').src = m.strMealThumb;
      document.getElementById('modalTitle').textContent = m.strMeal;
      document.getElementById('modalCategory').textContent = m.strCategory || '';
      document.getElementById('modalArea').textContent = m.strArea ? `${m.strArea} Cuisine` : '';
      document.getElementById('modalFavBtn').textContent = isFavorite(m.idMeal) ? '❤️' : '🤍';

      const ingList = [];
      for (let i = 1; i <= 20; i++) {
        const ing = m[`strIngredient${i}`];
        const measure = m[`strMeasure${i}`];
        if (ing && ing.trim()) ingList.push({ ing, measure: measure?.trim() || '' });
      }
      document.getElementById('modalIngredients').innerHTML = ingList.map(({ ing, measure }) => `
        <div class="flex items-center gap-2 bg-gray-50 rounded-lg px-2.5 py-1.5 text-xs">
          <span class="w-1.5 h-1.5 bg-orange-400 rounded-full flex-shrink-0"></span>
          <span class="text-gray-700 font-medium">${ing}</span>
          ${measure ? `<span class="text-gray-400 ml-auto">${measure}</span>` : ''}
        </div>`).join('');

      const steps = (m.strInstructions || '').split(/\r?\n/).filter(s => s.trim());
      document.getElementById('modalInstructions').innerHTML = steps.map((s, i) => `
        <div class="flex gap-2">
          <span class="text-orange-400 font-bold text-xs mt-0.5 flex-shrink-0">${i+1}.</span>
          <p>${s}</p>
        </div>`).join('');

      const links = [];
      if (m.strYoutube) links.push(`<a href="${m.strYoutube}" target="_blank" class="flex items-center gap-1.5 bg-red-50 text-red-600 hover:bg-red-100 text-xs px-3 py-2 rounded-lg font-medium transition-colors">▶ Watch on YouTube</a>`);
      if (m.strSource) links.push(`<a href="${m.strSource}" target="_blank" class="flex items-center gap-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs px-3 py-2 rounded-lg font-medium transition-colors">🔗 Original Recipe</a>`);
      document.getElementById('modalLinks').innerHTML = links.join('');

      document.getElementById('modal').classList.remove('hidden');
      document.body.style.overflow = 'hidden';
    }

    function closeModal() {
      document.getElementById('modal').classList.add('hidden');
      document.body.style.overflow = '';
    }

    document.getElementById('modal').addEventListener('click', function(e) {
      if (e.target === this) closeModal();
    });

    function isFavorite(id) { return favorites.some(f => f.id === id); }

    function quickFavorite(id, nameEncoded, thumb) {
      const name = decodeURIComponent(nameEncoded);
      toggleFavoriteById(id, name, thumb);
      document.querySelectorAll(`.fav-card-btn[data-id="${id}"]`).forEach(btn => {
        btn.textContent = isFavorite(id) ? '❤️' : '🤍';
      });
    }

    function toggleFavoriteFromModal() {
      if (!currentModalMeal) return;
      const m = currentModalMeal;
      toggleFavoriteById(m.idMeal, m.strMeal, m.strMealThumb);
      document.getElementById('modalFavBtn').textContent = isFavorite(m.idMeal) ? '❤️' : '🤍';
      document.querySelectorAll(`.fav-card-btn[data-id="${m.idMeal}"]`).forEach(btn => {
        btn.textContent = isFavorite(m.idMeal) ? '❤️' : '🤍';
      });
    }

    function toggleFavoriteById(id, name, thumb) {
      if (isFavorite(id)) {
        favorites = favorites.filter(f => f.id !== id);
        showToast('Removed from favorites');
      } else {
        favorites.push({ id, name, thumb });
        showToast('Added to favorites ❤️');
      }
      localStorage.setItem('rf_favorites', JSON.stringify(favorites));
      updateFavUI();
    }

    function updateFavUI() {
      const count = favorites.length;
      const el = document.getElementById('favCount');
      el.textContent = count;
      count > 0 ? el.classList.remove('hidden') : el.classList.add('hidden');
      document.getElementById('favPanelCount').textContent = count;
      renderFavPanel();
    }

    function renderFavPanel() {
      const list = document.getElementById('favList');
      if (favorites.length === 0) {
        list.innerHTML = '<div class="text-center text-gray-400 text-sm mt-10"><div class="text-3xl mb-2">🤍</div><p>No favorites yet</p></div>';
        return;
      }
      list.innerHTML = favorites.map(f => `
        <div class="flex items-center gap-3 p-2 rounded-xl hover:bg-gray-50 cursor-pointer group" onclick="openRecipe('${f.id}'); toggleFavoritesPanel();">
          <img src="${f.thumb}/preview" alt="${f.name}" class="w-12 h-12 rounded-lg object-cover flex-shrink-0" />
          <p class="text-sm font-medium text-gray-800 flex-1 line-clamp-2 group-hover:text-orange-500 transition-colors">${f.name}</p>
          <button onclick="event.stopPropagation(); toggleFavoriteById('${f.id}', '${encodeURIComponent(f.name)}', '${f.thumb}'); updateFavUI();" class="text-gray-300 hover:text-red-400 transition-colors flex-shrink-0 text-lg leading-none">✕</button>
        </div>`).join('');
    }

    function toggleFavoritesPanel() {
      const panel = document.getElementById('favPanel');
      const overlay = document.getElementById('favOverlay');
      const isHidden = panel.classList.contains('hidden');
      panel.classList.toggle('hidden', !isHidden);
      overlay.classList.toggle('hidden', !isHidden);
      if (!isHidden === false) renderFavPanel();
    }

    function showToast(msg) {
      const t = document.getElementById('toast');
      t.textContent = msg;
      t.classList.remove('hidden');
      setTimeout(() => t.classList.add('hidden'), 2200);
    }

    loadCategories();
    updateFavUI();
