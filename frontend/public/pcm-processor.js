class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.targetRate = 16000;
    this.buffer = [];
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0] || input[0].length === 0) return true;

    const samples = input[0];
    const ratio = sampleRate / this.targetRate;

    if (ratio === 1) {
      for (let i = 0; i < samples.length; i++) {
        this.buffer.push(samples[i]);
      }
    } else {
      for (let i = 0; i < samples.length; i += ratio) {
        this.buffer.push(samples[Math.floor(i)]);
      }
    }

    // Send ~100ms chunks (1600 samples at 16kHz)
    while (this.buffer.length >= 1600) {
      const chunk = this.buffer.splice(0, 1600);
      const pcm16 = new Int16Array(chunk.length);
      for (let i = 0; i < chunk.length; i++) {
        const s = Math.max(-1, Math.min(1, chunk[i]));
        pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      this.port.postMessage(pcm16.buffer, [pcm16.buffer]);
    }

    return true;
  }
}

registerProcessor('pcm-capture-processor', PcmCaptureProcessor);
