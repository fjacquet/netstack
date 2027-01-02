import { Component, type ReactNode } from 'react'

/** Shows `fallback` when the view inside cannot load or render, instead of blanking the app. */
export class ViewErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
