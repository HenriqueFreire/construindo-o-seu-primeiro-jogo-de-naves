const GameAudio = (() => {
    let ctx = null;
    let muted = false;

    function ensureContext() {
        if (!ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
                ctx = new AudioCtx();
            }
        }
        if (ctx && ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        return ctx;
    }

    function playTone({ type = 'sine', startFreq = 440, endFreq = 220, duration = 0.15, gainPeak = 0.12 }) {
        if (muted) return;
        const audio = ensureContext();
        if (!audio) return;

        const now = audio.currentTime;
        const osc = audio.createOscillator();
        const gain = audio.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

        gain.gain.setValueAtTime(gainPeak, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        osc.connect(gain);
        gain.connect(audio.destination);
        osc.start(now);
        osc.stop(now + duration);
    }

    function playNoise({ duration = 0.25, gainPeak = 0.16, filterFreq = 800 }) {
        if (muted) return;
        const audio = ensureContext();
        if (!audio) return;

        const sampleCount = Math.floor(audio.sampleRate * duration);
        const buffer = audio.createBuffer(1, sampleCount, audio.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < sampleCount; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const source = audio.createBufferSource();
        source.buffer = buffer;

        const filter = audio.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(filterFreq, audio.currentTime);
        filter.frequency.exponentialRampToValueAtTime(120, audio.currentTime + duration);

        const gain = audio.createGain();
        gain.gain.setValueAtTime(gainPeak, audio.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(audio.destination);
        source.start();
    }

    return {
        unlock() {
            ensureContext();
        },
        isMuted() {
            return muted;
        },
        toggleMute() {
            muted = !muted;
            return muted;
        },
        shoot() {
            playTone({ type: 'sawtooth', startFreq: 860, endFreq: 210, duration: 0.09, gainPeak: 0.08 });
        },
        explosion() {
            playNoise({ duration: 0.28, gainPeak: 0.18, filterFreq: 900 });
            playTone({ type: 'triangle', startFreq: 160, endFreq: 42, duration: 0.26, gainPeak: 0.16 });
        },
        rescue() {
            playTone({ type: 'sine', startFreq: 523.25, endFreq: 659.25, duration: 0.1, gainPeak: 0.12 });
            setTimeout(() => {
                playTone({ type: 'sine', startFreq: 659.25, endFreq: 1046.5, duration: 0.14, gainPeak: 0.12 });
            }, 70);
        },
        lost() {
            playTone({ type: 'square', startFreq: 280, endFreq: 110, duration: 0.22, gainPeak: 0.07 });
        },
        hit() {
            playNoise({ duration: 0.2, gainPeak: 0.14, filterFreq: 650 });
            playTone({ type: 'sawtooth', startFreq: 210, endFreq: 65, duration: 0.2, gainPeak: 0.14 });
        },
        start() {
            playTone({ type: 'triangle', startFreq: 330, endFreq: 660, duration: 0.16, gainPeak: 0.11 });
        },
        gameOver() {
            playTone({ type: 'sawtooth', startFreq: 330, endFreq: 160, duration: 0.22, gainPeak: 0.1 });
            setTimeout(() => {
                playTone({ type: 'sawtooth', startFreq: 220, endFreq: 80, duration: 0.35, gainPeak: 0.11 });
            }, 190);
        },
    };
})();
