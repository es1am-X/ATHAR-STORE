import { Component } from 'react'

export default class ErrorBoundary extends Component {
  state = { err: null }
  static getDerivedStateFromError(err) { return { err } }
  componentDidCatch(err, info) { console.error('athar crash', err, info) }
  render() {
    if (!this.state.err) return this.props.children
    return (
      <main style={{ maxWidth: 560, margin: '60px auto', padding: 20, fontFamily: 'inherit', textAlign: 'center' }}>
        <h1 style={{ color: '#990D0D' }}>حدث خطأ في الصفحة</h1>
        <p style={{ direction: 'ltr', background: 'rgba(0,0,0,.06)', borderRadius: 10, padding: 10, fontSize: 13 }}>{String(this.state.err.message || this.state.err)}</p>
        <button className="btn" onClick={() => { window.location.href = '/' }}>العودة للرئيسية</button>
      </main>
    )
  }
}
