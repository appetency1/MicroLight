// 本地存储：答案、结果、证据卡全部存在手机本地，不联网、不上传

import { STORAGE_KEYS } from './config.js'

function read(key, fallback) {
  try {
    const v = uni.getStorageSync(key)
    return v === '' || v === undefined || v === null ? fallback : v
  } catch (e) {
    return fallback
  }
}

function write(key, value) {
  try {
    uni.setStorageSync(key, value)
    return true
  } catch (e) {
    return false
  }
}

export const store = {
  saveSession(session) {
    return write(STORAGE_KEYS.session, session)
  },
  getSession() {
    return read(STORAGE_KEYS.session, null)
  },
  clearSession() {
    try { uni.removeStorageSync(STORAGE_KEYS.session) } catch (e) {}
  },

  // 答题进度：中途退出不丢已答内容
  saveProgress(p) {
    return write(STORAGE_KEYS.progress, Object.assign({}, p, { updatedAt: Date.now() }))
  },
  getProgress() {
    return read(STORAGE_KEYS.progress, null)
  },
  clearProgress() {
    try { uni.removeStorageSync(STORAGE_KEYS.progress) } catch (e) {}
  },

  saveResult(result) {
    return write(STORAGE_KEYS.result, result)
  },
  getResult() {
    return read(STORAGE_KEYS.result, null)
  },

  getEvidence() {
    return read(STORAGE_KEYS.evidence, [])
  },
  addEvidence(card) {
    const list = read(STORAGE_KEYS.evidence, [])
    list.unshift(card)
    write(STORAGE_KEYS.evidence, list.slice(0, 30))
    return list
  },
  findEvidence(careerId) {
    return read(STORAGE_KEYS.evidence, []).find(c => c.career_id === careerId) || null
  },

  // 验证记录：做完一次真事之后的反馈
  addVerify(rec) {
    const list = read(STORAGE_KEYS.verify, [])
    list.unshift(rec)
    write(STORAGE_KEYS.verify, list.slice(0, 30))
    return list
  },
  getVerify() {
    return read(STORAGE_KEYS.verify, [])
  },
  findVerify(jobName) {
    return read(STORAGE_KEYS.verify, []).find(v => v.job === jobName) || null
  },

  clearAll() {
    Object.values(STORAGE_KEYS).forEach(k => {
      try { uni.removeStorageSync(k) } catch (e) {}
    })
  }
}
