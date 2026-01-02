const express = require('express');
const { Client, LocalAuth } = require('whatsapp-web.js');
const QRCode = require('qrcode');

const app = express();
const PORT = 3000;

// Enable JSON parsing for API requests
app.use(express.json());

// --- GLOBAL VARIABLES (Bot State) ---
let clientReady = false;
let qrCodeUrl = null;

// Default Configuration
let config = {
    targetChannel: 'Netflix', // Default channel
    emojis: ['😂', '🔥', '❤️', '😮', '👏'], // Default emojis
    delay: 3000 // 3 seconds delay
};

// --- WHATSAPP CLIENT SETUP ---
const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    }
});

// Event: QR Code Generated
client.on('qr', async (qr) => {
    console.log('⚡ QR Code received. waiting for scan...');
    // Convert QR string to a Data URL (Image) for the browser
    qrCodeUrl = await QRCode.toDataURL(qr);
});

// Event: Client Ready
client.on('ready', () => {
    console.log('✅ WhatsApp Client is Ready!');
    clientReady = true;
    qrCodeUrl = null; // Clear QR once logged in
});

// Event: Auto-React Logic
client.on('message_create', async (msg) => {
    try {
        const chat = await msg.getChat();

        // Check if it's a Newsletter (Channel)
        if (chat.id.server === 'newsletter' && chat.name === config.targetChannel) {
            console.log(`📩 Post detected in ${chat.name}: ${msg.body.substring(0, 20)}...`);

            setTimeout(async () => {
                const randomEmoji = config.emojis[Math.floor(Math.random() * config.emojis.length)];
                await msg.react(randomEmoji);
                console.log(`🤖 Reacted with ${randomEmoji}`);
            }, config.delay);
        }
    } catch (err) {
        // Ignore errors
    }
});

// --- API ENDPOINTS ---

// 1. Start the Bot
app.get('/start', (req, res) => {
    if (clientReady) return res.send({ status: 'Already running' });
    
    console.log('Initializing client...');
    client.initialize().catch(err => console.error(err));
    res.send({ status: 'Client initializing... go to /qr to scan' });
});

// 2. Get QR Code (View this in browser)
app.get('/qr', (req, res) => {
    if (clientReady) return res.send('<h1>Already Logged In ✅</h1>');
    if (!qrCodeUrl) return res.send('<h1>Waiting for QR code... refresh in 5 seconds</h1>');

    // Returns an HTML page with the QR code image
    res.send(`
        <html>
            <body style="text-align:center; font-family:sans-serif; padding-top:50px;">
                <h2>Scan this with WhatsApp</h2>
                <img src="${qrCodeUrl}" />
                <p>Refresh if expired</p>
            </body>
        </html>
    `);
});

// 3. Check Status
app.get('/status', (req, res) => {
    res.json({
        loggedIn: clientReady,
        config: config
    });
});

// 4. Update Settings (Change Channel or Emojis)
// Send POST request with JSON body
app.post('/settings', (req, res) => {
    const { targetChannel, emojis, delay } = req.body;

    if (targetChannel) config.targetChannel = targetChannel;
    if (emojis) config.emojis = emojis;
    if (delay) config.delay = delay;

    console.log('⚙️ Configuration Updated:', config);
    res.json({ message: 'Configuration updated', currentConfig: config });
});

// Start Server
app.listen(PORT, () => {
    console.log(`🚀 API running on http://localhost:${PORT}`);
    console.log(`👉 Step 1: Open http://localhost:${PORT}/start`);
    console.log(`👉 Step 2: Open http://localhost:${PORT}/qr to scan`);
});
