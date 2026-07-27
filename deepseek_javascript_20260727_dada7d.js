// --- State ---
let games = [];
let currentUrl = '';

// --- DOM Refs ---
const gameList = document.getElementById('gameList');
const searchInput = document.getElementById('searchInput');
const displayFrame = document.getElementById('displayFrame');
const displayTitle = document.getElementById('displayTitle');
const proxyInput = document.getElementById('proxyInput');
const proxyGoBtn = document.getElementById('proxyGoBtn');
const backBtn = document.getElementById('backBtn');
const fullWindowBtn = document.getElementById('fullWindowBtn');
const addGameBtn = document.getElementById('addGameBtn');
const newGameName = document.getElementById('newGameName');
const newGameUrl = document.getElementById('newGameUrl');

// --- API Helpers ---
async function fetchGames() {
    const res = await fetch('/api/games');
    return res.json();
}

async function addGame(name, url) {
    const res = await fetch('/api/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, url })
    });
    return res.json();
}

async function deleteGame(id) {
    await fetch(`/api/games/${id}`, { method: 'DELETE' });
}

// --- Render Game List ---
function renderGames(filter = '') {
    const filtered = games.filter(g => 
        g.name.toLowerCase().includes(filter.toLowerCase())
    );

    if (filtered.length === 0) {
        gameList.innerHTML = '<div class="loading">No games found. Add one!</div>';
        return;
    }

    gameList.innerHTML = filtered.map(g => `
        <button data-id="${g.id}" class="game-btn">
            ${g.name}
            <span style="float:right; color:#6a4a8a; font-size:0.7em;">✕</span>
        </button>
    `).join('');

    // Add click handlers
    document.querySelectorAll('.game-btn').forEach(btn => {
        const id = parseInt(btn.dataset.id);
        const game = games.find(g => g.id === id);
        if (!game) return;

        // Click the name to load
        btn.addEventListener('click', (e) => {
            // If the click is on the ✕, delete
            if (e.target.tagName === 'SPAN') {
                deleteGame(id);
                loadGames();
                return;
            }
            loadGame(game.url, game.name);
        });
    });
}

// --- Load Game ---
function loadGame(url, title = 'Loading...') {
    currentUrl = url;
    displayTitle.textContent = title;
    // Use the proxy to load the game
    displayFrame.src = `/proxy?url=${encodeURIComponent(url)}`;
}

// --- Proxy Handler ---
function handleProxy() {
    let url = proxyInput.value.trim();
    if (!url) return;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = 'https://' + url;
    }
    loadGame(url, 'Proxy: ' + url);
}

// --- Back ---
function goBack() {
    displayFrame.src = 'about:blank';
    displayTitle.textContent = 'Arcade Terminal';
    currentUrl = '';
}

// --- Full Window ---
function openFullWindow() {
    if (currentUrl) {
        window.open(currentUrl, '_blank');
    } else {
        alert('Load a game or proxy first!');
    }
}

// --- Load Games from API ---
async function loadGames() {
    try {
        games = await fetchGames();
        renderGames(searchInput.value);
    } catch (err) {
        console.error('Failed to load games:', err);
        gameList.innerHTML = '<div class="loading">⚠️ Failed to load games. Is server running?</div>';
    }
}

// --- Add Game ---
async function handleAddGame() {
    const name = newGameName.value.trim();
    const url = newGameUrl.value.trim();
    if (!name || !url) {
        alert('Please enter both name and URL.');
        return;
    }
    await addGame(name, url);
    newGameName.value = '';
    newGameUrl.value = '';
    loadGames();
}

// --- Event Listeners ---
proxyGoBtn.addEventListener('click', handleProxy);
proxyInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleProxy();
});
backBtn.addEventListener('click', goBack);
fullWindowBtn.addEventListener('click', openFullWindow);
addGameBtn.addEventListener('click', handleAddGame);
searchInput.addEventListener('input', () => renderGames(searchInput.value));

// --- Init ---
loadGames();
goBack();

console.log('🔥 Deepseek Arcade Frontend loaded.');
console.log('🌐 Proxy endpoint: /proxy?url=...');