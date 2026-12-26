// AudioContext resamples the microphone to 16 kHz. Send only the mono input.
class TeaRecorder extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (channel) this.port.postMessage(channel);
    return true;
  }
}
registerProcessor("tea-mono", TeaRecorder);
