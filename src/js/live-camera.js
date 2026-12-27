class LiveCamera {
  constructor(app) {
    this.app = app;
    this.generation = 0;
    this.facing = 'environment';
    this.stream = null;
    this.video = null;
    this.opening = false;
    this.capturing = false;
    this.fromLanding = false;
    this.shuffleBeforeLive = null;
    this.placeholderSource = null;
    document.getElementById('landing-live').addEventListener('click', () => {
      if (this.fromLanding && this.active) this.stop();
      else this.start('environment', false, true);
    });
    document.getElementById('live-camera-exit').addEventListener('click', () => this.stop());
    document.getElementById('live-camera-switch').addEventListener('click', () => this.switchCamera());
    document.getElementById('live-camera-shutter').addEventListener('click', () => this.capture());
  }

  get active() {
    return this.opening || !!this.stream;
  }

  sync() {
    const headerButton = document.getElementById('header-add-live');
    headerButton.hidden = this.app.collage?.mode !== 'kaleidoscope';
    headerButton.disabled = !this.app.collage?.images.length;
    headerButton.setAttribute('aria-pressed', String(this.active));
    document.getElementById('header-add-live-label').textContent =
      this.opening ? 'Cancel camera' : this.stream ? 'Stop live' : 'Live camera';
    headerButton.title = this.opening ? 'Cancel camera request' : this.stream
      ? 'Stop live camera' : 'Use a live camera as the Kaleidoscope source';
    const landingButton = document.getElementById('landing-live');
    const landingOpening = this.fromLanding && this.opening;
    const landingLabel = landingOpening ? 'Cancel camera' : 'Start live Kaleidoscope with camera';
    landingButton.setAttribute('aria-label', landingLabel);
    landingButton.setAttribute('title', landingLabel);
    landingButton.setAttribute('data-opening', String(landingOpening));
    document.getElementById('landing-live-status').textContent = landingOpening ? 'Opening camera. Select again to cancel.' : '';
    document.getElementById('live-camera-controls').hidden = !this.stream || this.opening;
    document.getElementById('live-camera-shutter').disabled = this.capturing || this.opening;
    document.getElementById('live-camera-switch').disabled = this.capturing || this.opening;
  }

  releaseStream() {
    const stream = this.stream;
    this.stream = null;
    if (this.app.collage) {
      this.app.collage.liveCameraSource = null;
      this.app.collage.patternTexture = null;
    }
    if (this.video) this.video.srcObject = null;
    if (stream) stream.getTracks().forEach(track => track.stop());
    this.video = null;
  }

  beginLiveShuffle() {
    if (this.shuffleBeforeLive) return;
    const layout = document.getElementById('shuffle-layout');
    const style = document.getElementById('shuffle-styling');
    this.shuffleBeforeLive = { layout: layout.checked, style: style.checked };
    style.checked = false;
    if (!layout.checked) layout.checked = true;
    if (this.app.collage?.layout) this.app.updateArrangementPane();
  }

  restoreShuffle() {
    if (!this.shuffleBeforeLive) return;
    document.getElementById('shuffle-layout').checked = this.shuffleBeforeLive.layout;
    document.getElementById('shuffle-styling').checked = this.shuffleBeforeLive.style;
    this.shuffleBeforeLive = null;
    if (this.app.collage?.layout) this.app.updateArrangementPane();
  }

  stop({ preserveShuffle = false, returnToLanding = true } = {}) {
    const placeholder = this.placeholderSource;
    const shouldReturn = !preserveShuffle && returnToLanding && placeholder &&
      this.app.currentView === 'editor' && this.app.collage === placeholder.collage &&
      this.app.collage.mode === 'kaleidoscope' && this.app.collage.images[0]?.src === placeholder.src;
    if (!preserveShuffle) this.placeholderSource = null;
    ++this.generation;
    if (this.frame != null) window.cancelAnimationFrame(this.frame);
    this.frame = null;
    this.lastFrame = null;
    this.opening = false;
    this.capturing = false;
    this.fromLanding = false;
    this.releaseStream();
    if (!preserveShuffle) this.restoreShuffle();
    this.sync();
    if (shouldReturn) {
      this.app.goToLanding();
      return;
    }
    if (this.app.currentView === 'editor' && this.app.collage?.mode === 'kaleidoscope') {
      this.app.collage.render();
      this.app.patternControls?.sync();
    }
  }

  async start(facing = 'environment', exact = false, fromLanding = false) {
    if (this.app.importBlocked() || this.app.activeImportProgress || this.app.restoringHistory ||
        (fromLanding ? this.app.currentView !== 'landing'
          : this.app.currentView !== 'editor' || this.app.collage?.mode !== 'kaleidoscope' ||
            !this.app.collage.images.length)) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.app.showToast('Camera unavailable. Use a secure connection (HTTPS or localhost) and allow camera access.', 'error', 6000);
      return;
    }
    const generation = ++this.generation;
    const continuingLive = !!this.shuffleBeforeLive;
    const original = this.app.collage;
    const version = original?.projectVersion;
    const epoch = this.app.recoveryEpoch;
    const current = () => generation === this.generation && this.app.collage === original &&
      original?.projectVersion === version &&
      (fromLanding ? this.app.currentView === 'landing' && this.app.recoveryEpoch === epoch
        : this.app.currentView === 'editor' && original.mode === 'kaleidoscope');
    this.fromLanding = fromLanding;
    this.opening = true;
    this.sync();
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: exact ? { exact: facing } : { ideal: facing } },
      });
      if (!current()) {
        stream.getTracks().forEach(track => track.stop());
        if (generation === this.generation) this.stop();
        return;
      }
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      this.video = video;
      this.stream = stream;
      await video.play();
      if (!current()) {
        stream.getTracks().forEach(track => track.stop());
        video.srcObject = null;
        if (generation === this.generation) this.stop();
        return;
      }
      if (!video.videoWidth || !video.videoHeight) throw new Error('Camera supplied no video frame.');
      if (stream.getVideoTracks()[0]?.readyState === 'ended') throw new Error('Camera stopped before it was ready.');
      video.width = video.videoWidth;
      video.height = video.videoHeight;
      if (fromLanding) {
        const file = await this.sourceFile();
        if (!current()) {
          if (generation === this.generation) this.stop();
          return;
        }
        this.initializingDocument = true;
        let imported;
        try {
          imported = await this.app.importImages([file], {
            createNew: true, mode: 'kaleidoscope', liveStart: true,
            shouldContinue: () => current() && stream.getVideoTracks()[0]?.readyState !== 'ended',
          });
        } finally {
          this.initializingDocument = false;
        }
        if (generation !== this.generation) return;
        if (!imported) {
          const ended = stream.getVideoTracks()[0]?.readyState === 'ended';
          this.stop();
          if (ended) this.app.showToast('The camera stopped. Start live mode again to reconnect.', 'warning', 6000);
          return;
        }
        this.placeholderSource = { collage: this.app.collage, src: this.app.collage.images[0].src };
      }
      const collage = this.app.collage;
      if (stream.getVideoTracks()[0]?.readyState === 'ended') throw new Error('Camera stopped before it was ready.');
      this.facing = stream.getVideoTracks()[0]?.getSettings().facingMode || facing;
      this.opening = false;
      this.fromLanding = false;
      collage.liveCameraSource = video;
      collage.patternTexture = null;
      this.beginLiveShuffle();
      const defaults = defaultKaleidoscopeStart();
      if (!continuingLive && Object.entries(defaults).some(([key, value]) => collage.kaleidoscope[key] !== value)) {
        this.app.patternControls.finish();
        this.app.patternControls.edit(defaults, true);
      }
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (this.stream !== stream) return;
        this.stop();
        this.app.showToast('The camera stopped. Start live mode again to reconnect.', 'warning', 6000);
      });
      this.sync();
      this.app.closeComposePane(false);
      this.renderFrame(0);
      if (fromLanding && this.stream) document.getElementById('live-camera-shutter').focus({ preventScroll: true });
      return true;
    } catch (error) {
      if (generation !== this.generation) return;
      if (stream && this.stream !== stream) stream.getTracks().forEach(track => track.stop());
      this.stop({ preserveShuffle: continuingLive });
      console.error('Could not start camera:', error);
      this.app.showToast(exact
        ? 'Could not switch cameras. Check that the other camera is available.'
        : 'Could not start the camera. Check camera permissions and try again.', 'error', 6000);
      return false;
    }
  }

  async sourceFile(video = null) {
    const canvas = document.createElement('canvas');
    canvas.width = video ? video.videoWidth : 2;
    canvas.height = video ? video.videoHeight : 2;
    const ctx = canvas.getContext('2d');
    if (!ctx || !canvas.width || !canvas.height) throw new Error('Camera frame unavailable.');
    if (video) ctx.drawImage(video, 0, 0);
    else {
      ctx.fillStyle = '#e7e5df';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Could not encode camera source.');
    return new File([blob], 'camera.png', { type: 'image/png' });
  }

  renderFrame(time) {
    if (!this.stream) return;
    if (!this.lastFrame || time - this.lastFrame >= 67) {
      this.lastFrame = time;
      try {
        if (this.video.videoWidth && this.video.videoHeight) {
          this.video.width = this.video.videoWidth;
          this.video.height = this.video.videoHeight;
        }
        this.app.collage.patternTexture = null;
        this.app.collage.render();
        if (this.app.patternControls?.view === 'preview') this.app.patternControls.sync();
      } catch (error) {
        console.error('Could not render camera:', error);
        this.stop();
        this.app.showToast('Could not render the live camera. Your original source was kept.', 'error', 6000);
        return;
      }
    }
    this.frame = window.requestAnimationFrame(next => this.renderFrame(next));
  }

  async switchCamera() {
    if (!this.stream || this.opening || this.capturing) return;
    const previous = this.facing;
    const next = previous === 'user' ? 'environment' : 'user';
    this.stop({ preserveShuffle: true });
    let started = await this.start(next, true);
    if (started === false && !this.active) started = await this.start(previous);
    if (!started && !this.active) this.stop();
  }

  async capture() {
    if (!this.stream || this.opening || this.capturing || this.app.importBlocked()) return;
    const generation = this.generation;
    const video = this.video;
    this.capturing = true;
    this.sync();
    try {
      const file = await this.sourceFile(video);
      if (generation !== this.generation) return;
      const imported = await this.app.importImages([file], { replaceSource: true, preserveCaptureSettings: true });
      if (imported && generation === this.generation) {
        this.placeholderSource = null;
        this.stop();
      }
    } catch (error) {
      console.error('Could not capture photo:', error);
      this.app.showToast('Could not take the photo. Your original source was kept.', 'error', 6000);
    } finally {
      if (generation === this.generation) {
        this.capturing = false;
        this.sync();
      }
    }
  }
}
