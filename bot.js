const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');

async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');

    const sock = makeWASocket({
        logger: pino({ level: 'silent' }),
        auth: state
    });

    // Cek apakah belum teregistrasi
    if (!sock.authState.creds.registered) {
        const phoneNumber = '6287733312533'; // Nomor WhatsApp Bot Baru
        
        // Beri jeda 5 detik agar koneksi socket siap meminta pairing code
        setTimeout(async () => {
            try {
                console.log('Meminta kode pairing dari WhatsApp...');
                const code = await sock.requestPairingCode(phoneNumber);
                console.log(`\n========================================`);
                console.log(` KODE PAIRING ANDA: ${code} `);
                console.log(`========================================\n`);
            } catch (error) {
                console.error('Gagal meminta pairing code:', error);
            }
        }, 5000);
    }

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;

        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect?.error)?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('Koneksi terputus, mencoba menghubungkan kembali...', shouldReconnect);
            
            if (shouldReconnect) {
                connectToWhatsApp();
            }
        } else if (connection === 'open') {
            console.log('Bot WhatsApp berhasil terhubung!');
        }
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const m = messages[0];
        
        if (!m.message || m.key.fromMe) return;

        const messageContent = m.message.conversation || m.message.extendedTextMessage?.text;
        const sender = m.key.remoteJid;

        console.log(`Pesan masuk dari ${sender}: ${messageContent}`);

        // Respon untuk perintah !ping
        if (messageContent === '!ping') {
            await sock.sendMessage(sender, { text: 'Pong! Bot untuk proyek Ajax aktif.' });
        }

        // Respon otomatis saat ada pesan checkout masuk dari aplikasi
        if (messageContent && messageContent.toLowerCase().includes('checkout')) {
            await sock.sendMessage(sender, { 
                text: 'Halo Kak! Pesanan Anda via aplikasi Ajax Deliver sudah diterima oleh kami. Mohon tunggu sebentar ya, pesanan akan segera diproses. 🙏✨\n\n' +
                      'Silahkan pilih driver sesuai keinginan anda dengan memilih link grup yang ada di bawah:\n\n' +
                      '🔗 https://chat.whatsapp.com/IZk1kRjnGAV6IGSqku8uEn?s=cl&p=a&ilr=1' 
            });
        }
    });
}

connectToWhatsApp();