(function (root) {
  'use strict';

  class TutorialController {
    constructor() {
      this.active = false;
      this.stepIndex = 0;
    }

    start() {
      this.active = true;
      this.stepIndex = 0;
    }

    stop() {
      this.active = false;
    }

    next(totalSteps) {
      if (!this.active) return;
      if (this.stepIndex < totalSteps - 1) {
        this.stepIndex += 1;
      } else {
        this.active = false;
      }
    }

    onPlayerEvent(eventType, totalSteps) {
      if (!this.active) return;
      // Interactive progression tied to actual gameplay actions
      if (eventType === 'event_resolved' && this.stepIndex === 1) {
        this.stepIndex = 2;
      } else if (eventType === 'card_played' && (this.stepIndex === 2 || this.stepIndex === 3)) {
        this.stepIndex = 4;
      } else if (eventType === 'price_changed' && this.stepIndex === 4) {
        this.stepIndex = 5;
      } else if (eventType === 'turn_settled' && this.stepIndex <= 5) {
        this.stepIndex = Math.min(totalSteps - 1, 6);
      } else if (eventType === 'reward_resolved' && this.stepIndex >= 6) {
        this.active = false;
      }
    }

    render(containerEl, i18n, onNext, onSkip) {
      if (!containerEl) return;
      if (!this.active) {
        containerEl.hidden = true;
        containerEl.innerHTML = '';
        return;
      }
      const steps = i18n.t('tutorial.steps') || [];
      if (this.stepIndex >= steps.length) {
        this.active = false;
        containerEl.hidden = true;
        return;
      }
      const step = steps[this.stepIndex];
      const isLast = this.stepIndex === steps.length - 1;
      containerEl.hidden = false;
      containerEl.innerHTML = `
        <div class="tutorial-inner">
          <div class="tutorial-copy">
            <div>
              <span class="tutorial-step-tag">TUTORIAL ${this.stepIndex + 1} / ${steps.length}</span>
              <span class="tutorial-title">${step.title}</span>
            </div>
            <p class="tutorial-body">${step.body}</p>
          </div>
          <div class="tutorial-actions">
            <button type="button" class="btn btn-sm btn-primary" id="btn-tut-next">
              ${isLast ? i18n.t('tutorial.finish') : i18n.t('tutorial.next')}
            </button>
            <button type="button" class="btn btn-sm" id="btn-tut-skip">${i18n.t('tutorial.skip')}</button>
          </div>
        </div>
      `;
      const nextBtn = containerEl.querySelector('#btn-tut-next');
      const skipBtn = containerEl.querySelector('#btn-tut-skip');
      if (nextBtn) nextBtn.addEventListener('click', () => onNext(steps.length));
      if (skipBtn) skipBtn.addEventListener('click', () => onSkip());
    }
  }

  const exported = { TutorialController };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.ECSaga = root.ECSaga || {};
  root.ECSaga.tutorial = exported;
})(typeof globalThis !== 'undefined' ? globalThis : window);
