/** 输入框上方 dock 的番茄钟组件。状态全部来自 engine，组件只负责渲染与交互。 */

import { createElement as h, useEffect, useState } from 'react'
import { Toast } from '@deepseek-ai/dsh-client-ui-primitives'
import { t } from './locale.js'

const PHASE_COLOR = Object.freeze({
  idle: '#8a8f98',
  focusing: '#e05d4b',
  paused: '#c9922c',
  break: '#3f9d7c',
  breakPaused: '#6c8f83',
})

const rowStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  padding: '4px 12px',
  fontSize: '12px',
  lineHeight: '20px',
  color: 'inherit',
  minWidth: 0,
}

const buttonStyle = {
  fontSize: '12px',
  lineHeight: '18px',
  padding: '1px 8px',
  borderRadius: '6px',
  border: '1px solid color-mix(in srgb, currentColor 25%, transparent)',
  background: 'transparent',
  color: 'inherit',
  cursor: 'pointer',
}

const inputStyle = {
  width: '52px',
  fontSize: '12px',
  padding: '1px 4px',
  borderRadius: '4px',
  border: '1px solid color-mix(in srgb, currentColor 25%, transparent)',
  background: 'transparent',
  color: 'inherit',
}

function PhaseBadge({ label, color }) {
  return h('span', {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: '5px',
      whiteSpace: 'nowrap',
      color,
      fontWeight: 600,
    },
  }, h('span', {
    style: { width: '7px', height: '7px', borderRadius: '50%', background: color, display: 'inline-block' },
  }), label)
}

function ProgressBar({ progress, color }) {
  return h('div', {
    style: { flex: '1 1 80px', height: '3px', borderRadius: '2px', background: 'color-mix(in srgb, currentColor 12%, transparent)', minWidth: '40px' },
    role: 'progressbar',
    'aria-valuemin': 0,
    'aria-valuemax': 100,
    'aria-valuenow': Math.round(progress * 100),
  }, h('div', {
    style: {
      width: `${Math.round(progress * 100)}%`,
      height: '100%',
      borderRadius: '2px',
      background: color,
      transition: 'width 0.25s linear',
    },
  }))
}

function primaryLabel(view) {
  if (view.idle) return t('start')
  if (view.running) return t('pause')
  return t('resume')
}

const SETTINGS_RANGES = Object.freeze({
  focusMin: [1, 120],
  breakMin: [1, 60],
  longBreakMin: [5, 60],
  rounds: [0, 99],
})

function SettingsPanel({ draft, setDraft, errors, saved, onSave, onClose }) {
  const field = (key, labelKey) => {
    const [min, max] = SETTINGS_RANGES[key] ?? [1, 120]
    return h('label', {
      style: { display: 'inline-flex', alignItems: 'center', gap: '4px' },
    }, t(labelKey), h('input', {
      type: 'number',
      min,
      max,
      step: 1,
      style: inputStyle,
      value: draft[key],
      onChange: event => setDraft({ ...draft, [key]: event.target.value }),
    }))
  }

  return h('div', {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: '8px 12px',
      padding: '6px 12px 8px',
      borderTop: '1px solid color-mix(in srgb, currentColor 10%, transparent)',
    },
  },
  field('focusMin', 'focusMin'),
  field('breakMin', 'breakMin'),
  field('longBreakMin', 'longBreakMin'),
  field('rounds', 'rounds'),
  h('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px' } },
    h('input', {
      type: 'checkbox',
      checked: draft.longBreakEnabled,
      onChange: event => setDraft({ ...draft, longBreakEnabled: event.target.checked }),
    }),
    t('longBreakEnabled')),
  h('button', { type: 'button', style: buttonStyle, onClick: onSave }, t('save')),
  h('button', { type: 'button', style: buttonStyle, onClick: onClose }, t('confirmCancel')),
  saved ? h('span', { style: { color: '#3f9d7c' } }, t('saved')) : null,
  errors.length > 0
    ? h('span', { style: { color: '#e05d4b' } }, errors.join('；'))
    : null,
  // FR-9 第 8 节：刷新会重置计时，只在设置面板里提示，不在 dock 常驻区提示（TC-33）。
  h('div', {
    style: { flexBasis: '100%', fontSize: '11px', lineHeight: '16px', opacity: 0.55 },
  }, t('refreshNote')))
}

export function createDock(engine) {
  return function PomodoroDock() {
    const [view, setView] = useState(() => engine.getView())
    const [settingsOpen, setSettingsOpen] = useState(false)
    const [saved, setSaved] = useState(false)
    const [errors, setErrors] = useState([])
    const [draft, setDraft] = useState(() => ({ ...view.config }))
    const [confirmOpen, setConfirmOpen] = useState(false)

    useEffect(() => engine.subscribe(() => setView(engine.getView())), [])

    const color = PHASE_COLOR[view.phase] ?? PHASE_COLOR.idle

    const openSettings = () => {
      setDraft({ ...engine.getState().config })
      setErrors([])
      setSaved(false)
      setSettingsOpen(!settingsOpen)
    }

    const saveSettings = () => {
      const result = engine.configure({
        focusMin: Number(draft.focusMin),
        breakMin: Number(draft.breakMin),
        longBreakMin: Number(draft.longBreakMin),
        longBreakEnabled: draft.longBreakEnabled,
        rounds: Number(draft.rounds),
      })
      setErrors(result)
      setSaved(result.length === 0)
      if (result.length === 0) setDraft({ ...engine.getState().config })
    }

    const onReset = () => {
      if (engine.requestReset() === 'confirm') setConfirmOpen(true)
    }

    const row = h('div', { style: rowStyle },
      h(PhaseBadge, { label: t(view.phaseLabel), color }),
      h('span', {
        style: { fontVariantNumeric: 'tabular-nums', fontFamily: 'ui-monospace, monospace', fontSize: '13px', whiteSpace: 'nowrap' },
      }, view.timeText),
      h(ProgressBar, { progress: view.progress, color }),
      h('span', { style: { whiteSpace: 'nowrap', opacity: 0.7 } },
        `${t('completed')} ${view.completedRounds}${view.config.rounds > 0 ? ` / ${view.config.rounds}` : ''} ${t('roundUnit')}`),
      h('button', {
        type: 'button',
        style: { ...buttonStyle, borderColor: color, color },
        onClick: () => (view.idle ? engine.start() : engine.togglePause()),
      }, primaryLabel(view)),
      view.idle ? null : h('button', { type: 'button', style: buttonStyle, onClick: onReset }, t('reset')),
      h('button', {
        type: 'button',
        style: buttonStyle,
        title: t('settings'),
        onClick: openSettings,
      }, '⚙'),
      h('button', {
        type: 'button',
        style: buttonStyle,
        onClick: () => { engine.configure({ soundEnabled: !view.config.soundEnabled }); setSaved(false) },
      }, view.config.soundEnabled ? t('soundOn') : t('soundOff')))

    const confirmBar = confirmOpen
      ? h('div', {
        style: { display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 12px', borderTop: '1px solid color-mix(in srgb, currentColor 10%, transparent)' },
      },
      h('span', null, t('confirmTitle')),
      h('button', {
        type: 'button',
        style: { ...buttonStyle, borderColor: '#e05d4b', color: '#e05d4b' },
        onClick: () => { setConfirmOpen(false); engine.forceReset() },
      }, t('confirmOk')),
      h('button', {
        type: 'button',
        style: buttonStyle,
        onClick: () => setConfirmOpen(false),
      }, t('confirmCancel')))
      : null

    const settings = settingsOpen
      ? h(SettingsPanel, {
        draft,
        setDraft,
        errors,
        saved,
        onSave: saveSettings,
        onClose: () => setSettingsOpen(false),
      })
      : null

    const toast = view.toast
      ? h(Toast, { key: view.toast.seq, text: view.toast.text, onDone: () => engine.dismissToast() })
      : null

    return h('div', { style: { display: 'block', width: '100%', minWidth: 0 } },
      row,
      confirmBar,
      settings,
      toast)
  }
}
