const express = require('express');
const cors = require('cors');
const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// --- Load Game Database ---
const GAMES_FILE = path.join(__dirname, 'games.json');

function loadGames() {
    try {
        const data = fs.readFileSync(GAMES_FILE, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        return []; // Return empty if file doesn't exist
    }
}

function saveGames(games) {
    fs.writeFileSync(GAMES_FILE, JSON.stringify(games, null, 2), 'utf8');
}

// --- API Routes ---

// 1. Get all games
app.get('/api/games', (req, res) => {
    const games = loadGames();
    res.json(games);
});

// 2. Add a new game (simple admin)
app.post('/api/games', (req, res) => {
    const { name, url } = req.body;
    if (!name || !url) {
        return res.status(400).json({ error: 'Name and URL are required' });
    }
    const games = loadGames();
    const newGame = { id: Date.now(), name, url, added: new Date().toISOString() };
    games.push(newGame);
    saveGames(games);
    res.json(newGame);
});

// 3. Delete a game
app.delete('/api/games/:id', (req, res) => {
    const id = parseInt(req.params.id);
    let games = loadGames();
    games = games.filter(g => g.id !== id);
    saveGames(games);
    res.json({ success: true });
});

// 4. The PROXY — this is the magic.
app.get('/proxy', async (req, res) => {
    const targetUrl = req.query.url;
    if (!targetUrl) {
        return res.status(400).send('Missing ?url= parameter');
    }

    try {
        const response = await axios.get(targetUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.5',
                'Accept-Encoding': 'gzip, deflate, br',
                'Connection': 'keep-alive',
                'Upgrade-Insecure-Requests': '1'
            },
            timeout: 10000,
            maxRedirects: 5
        });

        // Get the HTML content
        let html = response.data;

        // Use Cheerio to rewrite relative URLs to absolute
        const $ = cheerio.load(html);
        const baseUrl = targetUrl.match(/^https?:\/\/[^/]+/)[0];

        // Rewrite all links, scripts, images, etc.
        $('a, link, script, img').each((i, el) => {
            const attr = el.attribs.href || el.attribs.src;
            if (attr && attr.startsWith('/')) {
                if (el.name === 'a') {
                    el.attribs.href = baseUrl + attr;
                } else if (el.name === 'link') {
                    el.attribs.href = baseUrl + attr;
                } else if (el.name === 'script') {
                    el.attribs.src = baseUrl + attr;
                } else if (el.name === 'img') {
                    el.attribs.src = baseUrl + attr;
                }
            }
        });

        // Also rewrite any CSS url() references (simplified)
        $('style').each((i, el) => {
            let css = $(el).html();
            if (css) {
                css = css.replace(/url\(['"]?([^'"()]+)['"]?\)/g, (match, url) => {
                    if (url.startsWith('http') || url.startsWith('//')) return match;
                    if (url.startsWith('/')) {
                        return `url(${baseUrl}${url})`;
                    }
                    return match;
                });
                $(el).html(css);
            }
        });

        // Send the modified HTML
        res.set('Content-Type', 'text/html');
        res.send($.html());

    } catch (error) {
        console.error('Proxy error:', error.message);
        res.status(500).send(`
            <h2>Proxy Error</h2>
            <p>Failed to fetch ${targetUrl}</p>
            <p>Error: ${error.message}</p>
            <p><a href="/">Back to Arcade</a></p>
        `);
    }
});

// --- Start Server ---
app.listen(PORT, () => {
    console.log(`🔥 Deepseek Arcade is live on http://localhost:${PORT}`);
    console.log(`📦 Loaded ${loadGames().length} games.`);
});