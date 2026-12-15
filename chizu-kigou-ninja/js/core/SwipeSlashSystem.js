(function () {
  "use strict";

  window.NinjaCore = window.NinjaCore || {};

  class SwipeSlashSystem {
    constructor(scene, options) {
      this.scene = scene;
      this.getTargets = options.getTargets;
      this.getHitArea = options.getHitArea;
      this.onHit = options.onHit;
      this.isBoundary = options.isBoundary || (() => false);
      this.onSwipeBegin = options.onSwipeBegin || function () {};
      this.onSwipeEnd = options.onSwipeEnd || function () {};
      this.onHits = options.onHits;
      this.getWindowMs = options.getWindowMs || (() => 0);
      this.getRearmMs = options.getRearmMs;
      this.onSlashTravel = options.onSlashTravel || function () {};
      this.fadeTime = options.fadeTime || 200;
      this.reducedMotion = Boolean(options.reducedMotion);
      const numeric = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
      this.speedWindowMs = Math.max(20, numeric(options.speedWindowMs, 55));
      this.speedSmoothing = Math.max(0, Math.min(1, numeric(options.speedSmoothing, 0.35)));
      this.speedMin = Math.max(0, numeric(options.speedMin, 0.35));
      this.speedMax = Math.max(this.speedMin + 0.01, numeric(options.speedMax, 2.2));
      this.widthSpeedBonus = Math.max(0, numeric(options.widthSpeedBonus, 0.20));
      this.glowSpeedBonus = Math.max(0, numeric(options.glowSpeedBonus, 0.18));
      this.trailSpeedBonusMs = Math.max(0, Math.min(300 - this.fadeTime, numeric(options.trailSpeedBonusMs, 60)));
      this.onSpeedSample = options.onSpeedSample || function () {};
      this.clock = options.clock || (() => performance.now());
      this.enabled = true;
      this.zoneVisual = false;
      this.active = false;
      this.pointerId = null;
      // 同じ指で誤答札を往復しても再判定しない。消えた札は保持しない。
      this.hitTargets = new WeakSet();
      this.segments = [];
      this.points = [];
      this.lastPoint = null;
      this.totalDistance = 0;
      this.travelSoundPlayed = false;
      this.speedSamples = [];
      this.rawSpeed = 0;
      this.smoothedSpeed = 0;
      this.visualIntensity = 0;
      this.speedValid = false;

      this.graphics = scene.add.graphics().setDepth(900);
      this.tipGraphics = scene.add.graphics().setDepth(901);

      this._downHandler = this._handleDown.bind(this);
      this._moveHandler = this._handleMove.bind(this);
      this._upHandler = this._handleUp.bind(this);
      this._cancelHandler = () => this.cancel();
      this._outsideHandler = pointer => {
        if (pointer.id === this.pointerId) this.cancel();
      };
      this._interruptions = ["pointercancel", "touchcancel", "blur", "pagehide", "resize"];

      scene.input.on("pointerdown", this._downHandler);
      scene.input.on("pointermove", this._moveHandler);
      scene.input.on("pointerup", this._upHandler);
      scene.input.on("pointerupoutside", this._outsideHandler);
      scene.input.on("gameout", this._cancelHandler);
      scene.events.on("pause", this._cancelHandler);
      scene.events.on("sleep", this._cancelHandler);
      for (const event of this._interruptions) window.addEventListener(event, this._cancelHandler, true);
      document.addEventListener("visibilitychange", this._cancelHandler);
    }

    setEnabled(value, keepContact = false) {
      this.enabled = Boolean(value);
      this.trackWhileDisabled = !this.enabled && keepContact;
      if (!this.enabled) {
        if (keepContact) this.breakStroke();
        else this.cancel();
      }
    }

    setZoneVisual(value) { this.zoneVisual = Boolean(value); }

    _inside(pointer) {
      const { width, height } = this.scene.scale.gameSize;
      return pointer.x >= 0 && pointer.y >= 0 && pointer.x < width && pointer.y < height;
    }

    _handleDown(pointer) {
      if ((!this.enabled && !this.trackWhileDisabled) || this.active || !this._inside(pointer)) return;
      const point = { x: pointer.x, y: pointer.y };
      this.active = true;
      this.pointerId = pointer.id;
      this.lastPoint = point;
      this.totalDistance = 0;
      this.travelSoundPlayed = false;
      if (this.enabled) this._beginStroke(point, this.clock());
    }

    _beginStroke(point, now) {
      if (!this.speedSamples.length) this._resetSpeed(point, now);
      this.points = [{ x: point.x, y: point.y, t: now }];
      this.firstHitAt = null;
      this.committedDirection = null;
      this.lastMoveAt = now;
      this.onSwipeBegin({ point });
    }

    _resetSpeed(point, now) {
      this.speedSamples = point ? [{ x: point.x, y: point.y, t: now }] : [];
      this.rawSpeed = 0;
      this.smoothedSpeed = 0;
      this.visualIntensity = 0;
      this.speedValid = false;
    }

    _handleMove(pointer) {
      if (!this.active || pointer.id !== this.pointerId) return;
      if (!pointer.isDown || !this._inside(pointer)) return this.cancel();
      const current = { x: pointer.x, y: pointer.y };
      if (this.enabled) this._processPoint(current);
      else this.lastPoint = current; // ZONE切替中は座標だけを追い、後で線分を再生しない。
    }

    _handleUp(pointer) {
      if (!this.active || pointer.id !== this.pointerId) return;
      if (!this._inside(pointer) || pointer.wasCanceled) return this.cancel();
      if (this.enabled) this._processPoint({ x: pointer.x, y: pointer.y });
      this._finishSwipe(false);
    }

    _expireStroke(now) {
      if (!this.points.length && !this.speedSamples.length) return;
      const limit = this.getWindowMs();
      if (!limit) return;
      const idle = now - this.lastMoveAt > limit;
      if (idle || (this.firstHitAt !== null && now - this.firstHitAt > limit) ||
          (this.committedDirection && now - this.lastHitAt >= this.getRearmMs())) {
        this._endStroke(false);
        if (idle) this._resetSpeed();
      }
    }

    _processPoint(current) {
      const previous = this.lastPoint;
      const dx = current.x - previous.x;
      const dy = current.y - previous.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 2) return;

      const now = this.clock();
      this._expireStroke(now);
      // 成立前は折り返しも有効。成立後に向きを変えれば次の一本を始める。
      const dir = this.committedDirection;
      if (dir && dx * dir.x + dy * dir.y <= 0) this._endStroke(false);
      if (!this.points.length) this._beginStroke(previous, now);
      this.lastMoveAt = now;
      this._sampleSpeed(current, now);
      const steps = Math.max(1, Math.ceil(distance / 18));
      let segmentStart = previous;
      for (let i = 1; i <= steps; i += 1) {
        const segmentEnd = {
          x: previous.x + dx * (i / steps),
          y: previous.y + dy * (i / steps)
        };
        this._addTrailSegment(segmentStart, segmentEnd, this.visualIntensity);
        segmentStart = segmentEnd;
      }

      this.totalDistance += distance;
      if (!this.travelSoundPlayed && this.totalDistance >= 28) {
        this.travelSoundPlayed = true;
        this.onSlashTravel();
      }

      current.t = now;
      this.points.push(current);
      if (this.points.length > 28) this.points.shift();
      const limit = this.getWindowMs();
      while (limit && this.points.length > 2 && now - this.points[0].t > limit) this.points.shift();
      this.lastPoint = current;

      // 通過順に処理し、回避対象までの区間ごとに確定する。
      const contacts = [];
      for (const target of this.getTargets() || []) {
        if (!target || !target.active || target.__cut || this.hitTargets.has(target)) continue;
        const hit = this._segmentHitDetails(previous, current, target);
        if (hit) contacts.push({ target, hit });
      }
      if (!contacts.length) return;
      if (contacts.length > 1) contacts.sort((a, b) => a.hit.tMin - b.hit.tMin);
      let wrong = false, correct = false;
      for (const { target, hit } of contacts) {
        if (!this.enabled || !this.active) return;
        if (!target.active || this.hitTargets.has(target)) continue;
        const boundary = this.isBoundary(target);
        if (boundary) {
          // 特殊アイテムの手前で精算し、ZONE移行・終了なら後続を打ち切る。
          this.points[this.points.length - 1] = { ...hit.worldPoint, t: now };
          if (limit && correct) this.onHits({ points: this.points.slice() });
          if (!this.enabled || !this.active || !target.active) return;
          this._endStroke(true);
          wrong = correct = false;
        }
        this.hitTargets.add(target);
        const result = this.onHit(target, {
          from: previous,
          to: current,
          vector: { x: dx, y: dy },
          angle: Math.atan2(dy, dx),
          hitPoint: hit.worldPoint,
          localHitPoint: hit.localPoint,
          localVector: hit.localVector,
          hitArea: hit.area,
          distance,
          totalDistance: this.totalDistance,
          speedIntensity: this.visualIntensity,
          swipeSpeed: this.smoothedSpeed
        });
        if (boundary) {
          if (!this.enabled || !this.active) return;
          this._beginStroke(hit.worldPoint, now);
          this.points.push(current);
          continue;
        }
        if (result === false) wrong = true;
        if (result === true) correct = true;
      }
      if (!limit) return;
      if (correct) {
        if (this.firstHitAt === null) this.firstHitAt = now;
        this.lastHitAt = now;
        const awarded = this.onHits({ points: this.points.slice() });
        if (awarded && this.points.length) this.committedDirection = { x: dx, y: dy };
      }
      if (wrong) this._endStroke(false);
    }

    _endStroke(cancelled) {
      if (!this.points.length) return;
      const points = this.points;
      this.points = [];
      this.committedDirection = null;
      this.firstHitAt = null;
      this.lastHitAt = null;
      this.onSwipeEnd({ points, cancelled });
    }

    breakStroke() {
      this._endStroke(true);
      this._resetSpeed();
      this.segments.length = 0;
    }

    cancel() {
      if (this.active) this._finishSwipe(true);
      this.segments.length = 0;
    }

    _finishSwipe(cancelled) {
      this.active = false;
      this.pointerId = null;
      this.lastPoint = null;
      this.hitTargets = new WeakSet();
      this._resetSpeed();
      this._endStroke(cancelled);
    }

    _sampleSpeed(point, now) {
      if (!Number.isFinite(now)) return;
      const samples = this.speedSamples;
      const last = samples[samples.length - 1];
      if (last && now < last.t) {
        samples.length = 0;
        this.speedValid = false;
        this.rawSpeed = 0;
        this.smoothedSpeed = 0;
        this.visualIntensity = 0;
      }
      if (last && now - last.t > this.speedWindowMs * 2) {
        this.speedValid = false;
        this.smoothedSpeed = 0;
      }
      samples.push({ x: point.x, y: point.y, t: now });
      while (samples.length > 2 && samples[1].t <= now - this.speedWindowMs) samples.shift();
      if (samples.length > 12) samples.shift();
      const first = samples[0];
      const elapsed = now - first.t;
      if (elapsed < 8) return;
      const raw = Math.min(this.speedMax, Math.hypot(point.x - first.x, point.y - first.y) / elapsed);
      this.rawSpeed = Number.isFinite(raw) ? raw : 0;
      this.smoothedSpeed = this.speedValid
        ? this.smoothedSpeed * (1 - this.speedSmoothing) + this.rawSpeed * this.speedSmoothing
        : this.rawSpeed;
      this.speedValid = true;
      this.visualIntensity = Math.max(0, Math.min(1,
        (this.smoothedSpeed - this.speedMin) / (this.speedMax - this.speedMin)
      ));
      this.onSpeedSample({ rawSpeed: this.rawSpeed, smoothedSpeed: this.smoothedSpeed, intensity: this.visualIntensity });
    }

    getCurrentSpeed() {
      return this.smoothedSpeed;
    }

    getVisualIntensity() {
      return this.visualIntensity;
    }

    _segmentHitsTarget(from, to, target) {
      return Boolean(this._segmentHitDetails(from, to, target));
    }

    _segmentHitDetails(from, to, target) {
      const area = this.getHitArea(target);
      if (!area) return null;
      const rotation = -(area.rotation || 0);
      const cos = Math.cos(rotation);
      const sin = Math.sin(rotation);
      const localA = this._toLocal(from, area.x, area.y, cos, sin);
      const localB = this._toLocal(to, area.x, area.y, cos, sin);
      const halfWidth = area.width / 2;
      const halfHeight = area.height / 2;
      const intersection = area.radius ? this._clipCircle(localA, localB, area.radius) : this._clipSegmentToAabb(
        localA,
        localB,
        -halfWidth,
        -halfHeight,
        halfWidth,
        halfHeight
      );
      if (!intersection) return null;

      const hitT = (intersection.tMin + intersection.tMax) / 2;
      const localPoint = {
        x: localA.x + (localB.x - localA.x) * hitT,
        y: localA.y + (localB.y - localA.y) * hitT
      };
      const worldRotation = area.rotation || 0;
      const worldCos = Math.cos(worldRotation);
      const worldSin = Math.sin(worldRotation);
      return {
        area,
        localPoint,
        localVector: {
          x: localB.x - localA.x,
          y: localB.y - localA.y
        },
        worldPoint: {
          x: area.x + localPoint.x * worldCos - localPoint.y * worldSin,
          y: area.y + localPoint.x * worldSin + localPoint.y * worldCos
        },
        tMin: intersection.tMin,
        tMax: intersection.tMax
      };
    }

    _clipCircle(a, b, radius) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const length2 = dx * dx + dy * dy;
      const c = a.x * a.x + a.y * a.y - radius * radius;
      if (!length2) return null;
      const dot = a.x * dx + a.y * dy;
      const discriminant = dot * dot - length2 * c;
      if (discriminant < 0) return null;
      const span = Math.sqrt(discriminant);
      const tMin = Math.max(0, (-dot - span) / length2);
      const tMax = Math.min(1, (-dot + span) / length2);
      return tMin <= tMax ? { tMin, tMax } : null;
    }

    _toLocal(point, centerX, centerY, cos, sin) {
      const x = point.x - centerX;
      const y = point.y - centerY;
      return { x: x * cos - y * sin, y: x * sin + y * cos };
    }

    _segmentIntersectsAabb(a, b, minX, minY, maxX, maxY) {
      return Boolean(this._clipSegmentToAabb(a, b, minX, minY, maxX, maxY));
    }

    _clipSegmentToAabb(a, b, minX, minY, maxX, maxY) {
      let tMin = 0;
      let tMax = 1;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const checks = [
        [-dx, a.x - minX],
        [dx, maxX - a.x],
        [-dy, a.y - minY],
        [dy, maxY - a.y]
      ];

      for (const pair of checks) {
        const p = pair[0];
        const q = pair[1];
        if (Math.abs(p) < 1e-8) {
          if (q < 0) return null;
          continue;
        }
        const ratio = q / p;
        if (p < 0) {
          if (ratio > tMax) return null;
          if (ratio > tMin) tMin = ratio;
        } else {
          if (ratio < tMin) return null;
          if (ratio < tMax) tMax = ratio;
        }
      }
      return { tMin, tMax };
    }

    _addTrailSegment(from, to, intensity) {
      this.segments.push({
        x1: from.x, y1: from.y, x2: to.x, y2: to.y,
        born: this.scene.time.now,
        intensity: Math.max(0, Math.min(1, Number(intensity) || 0))
      });
      if (this.segments.length > 72) this.segments.splice(0, this.segments.length - 72);
    }

    update(now) {
      if (this.active && this.enabled) this._expireStroke(this.clock());
      const fade = (this.reducedMotion ? Math.min(130, this.fadeTime) : this.fadeTime) +
        (this.zoneVisual && !this.reducedMotion ? 35 : 0);
      this.segments = this.segments.filter((segment) =>
        now - segment.born < fade + (this.reducedMotion ? 0 : this.trailSpeedBonusMs * segment.intensity)
      );
      this.graphics.clear();
      this.tipGraphics.clear();

      for (let index = 0; index < this.segments.length; index += 1) {
        const segment = this.segments[index];
        const intensity = this.reducedMotion ? 0 : segment.intensity;
        const segmentFade = fade + this.trailSpeedBonusMs * intensity;
        const alpha = Math.max(0, 1 - (now - segment.born) / segmentFade);
        // 古い線分は細く薄く、指先に近い線分は太く明るい。軌跡・Hit履歴は変更しない。
        const recency = this.segments.length === 1 ? 1 : index / (this.segments.length - 1);
        const taper = (0.58 + recency * 0.42) * (0.72 + alpha * 0.28);
        const visualAlpha = alpha * (0.56 + recency * 0.44);
        if (!this.reducedMotion) {
          this.graphics.lineStyle(15 * taper * (1 + this.glowSpeedBonus * intensity) * (this.zoneVisual ? 1.26 : 1), 0x3ba8ff, visualAlpha * (this.zoneVisual ? .26 : .18) + visualAlpha * .05 * intensity);
          this.graphics.lineBetween(segment.x1, segment.y1, segment.x2, segment.y2);
          this.graphics.lineStyle(8 * taper * (1 + this.widthSpeedBonus * intensity) * (this.zoneVisual ? 1.2 : 1), 0xa7e7ff, visualAlpha * (this.zoneVisual ? .64 : .52) + visualAlpha * .10 * intensity);
          this.graphics.lineBetween(segment.x1, segment.y1, segment.x2, segment.y2);
        }
        this.graphics.lineStyle(Math.max(1.5, 3 * taper * (1 + this.widthSpeedBonus * intensity) * (this.zoneVisual ? 1.18 : 1)), 0xffffff, visualAlpha * (0.96 + 0.04 * intensity));
        this.graphics.lineBetween(segment.x1, segment.y1, segment.x2, segment.y2);
      }

      if (this.active && this.lastPoint) {
        this.tipGraphics.fillStyle(0xffffff, 0.9);
        this.tipGraphics.fillCircle(this.lastPoint.x, this.lastPoint.y, this.reducedMotion ? 3 : 5);
        if (!this.reducedMotion) {
          this.tipGraphics.lineStyle(2, 0x77d8ff, 0.55);
          this.tipGraphics.strokeCircle(this.lastPoint.x, this.lastPoint.y, 10);
        }
      }
    }

    destroy() {
      if (!this.scene) return;
      this.scene.input.off("pointerdown", this._downHandler);
      this.scene.input.off("pointermove", this._moveHandler);
      this.scene.input.off("pointerup", this._upHandler);
      this.cancel();
      this.scene.input.off("pointerupoutside", this._outsideHandler);
      this.scene.input.off("gameout", this._cancelHandler);
      this.scene.events.off("pause", this._cancelHandler);
      this.scene.events.off("sleep", this._cancelHandler);
      for (const event of this._interruptions) window.removeEventListener(event, this._cancelHandler, true);
      document.removeEventListener("visibilitychange", this._cancelHandler);
      if (this.graphics) this.graphics.destroy();
      if (this.tipGraphics) this.tipGraphics.destroy();
      this.segments = [];
      this.speedSamples = [];
      this.scene = null;
    }
  }

  window.NinjaCore.SwipeSlashSystem = SwipeSlashSystem;
})();
