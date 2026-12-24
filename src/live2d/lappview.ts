/**
 * Adapted from Live2D CubismWebSamples Demo (commit b7d5a30...).
 * Copyright(c) Live2D Inc. All rights reserved.
 * Licensed under the Live2D Open Software license.
 *
 * Prototype changes: no background sprite, gear, or sample click controls;
 * adds scale + coordinate transforms for the overlay hit testing.
 */

import { CubismMatrix44 } from '@framework/math/cubismmatrix44';
import { CubismViewMatrix } from '@framework/math/cubismviewmatrix';

import * as LAppDefine from './lappdefine';
import { LAppSubdelegate } from './lappsubdelegate';

export class LAppView {
  private _subdelegate: LAppSubdelegate;
  private _deviceToScreen = new CubismMatrix44();
  private _viewMatrix = new CubismViewMatrix();
  private _scale = 1.0;

  public initialize(subdelegate: LAppSubdelegate): void {
    this._subdelegate = subdelegate;
    const { width, height } = subdelegate.getCanvas();
    const ratio = Math.max(1, width) / Math.max(1, height);
    const left = -ratio;
    const right = ratio;
    const bottom = LAppDefine.ViewLogicalLeft;
    const top = LAppDefine.ViewLogicalRight;

    this._viewMatrix = new CubismViewMatrix();
    this._viewMatrix.setScreenRect(left, right, bottom, top);
    this._viewMatrix.scale(this._scale, this._scale);

    this._deviceToScreen = new CubismMatrix44();
    this._deviceToScreen.loadIdentity();
    if (width > height) {
      const screenW = Math.abs(right - left);
      this._deviceToScreen.scaleRelative(screenW / width, -screenW / width);
    } else {
      const screenH = Math.abs(top - bottom);
      this._deviceToScreen.scaleRelative(screenH / height, -screenH / height);
    }
    this._deviceToScreen.translateRelative(-width * 0.5, -height * 0.5);

    this._viewMatrix.setMaxScale(LAppDefine.ViewMaxScale);
    this._viewMatrix.setMinScale(LAppDefine.ViewMinScale);
    this._viewMatrix.setMaxScreenRect(
      LAppDefine.ViewLogicalMaxLeft,
      LAppDefine.ViewLogicalMaxRight,
      LAppDefine.ViewLogicalMaxBottom,
      LAppDefine.ViewLogicalMaxTop
    );
  }

  public setScale(scale: number): void {
    this._scale = scale;
    this.initialize(this._subdelegate);
  }

  public getScale(): number {
    return this._scale;
  }

  public render(): void {
    const manager = this._subdelegate.getLive2DManager();
    if (manager != null) {
      manager.setViewMatrix(this._viewMatrix);
      manager.onUpdate();
    }
  }

  public release(): void {
    // Matrix objects are owned by this view and become collectible with it.
  }

  transformViewX(deviceX: number): number {
    const screenX = this._deviceToScreen.transformX(deviceX);
    return this._viewMatrix.invertTransformX(screenX);
  }

  transformViewY(deviceY: number): number {
    const screenY = this._deviceToScreen.transformY(deviceY);
    return this._viewMatrix.invertTransformY(screenY);
  }
}

