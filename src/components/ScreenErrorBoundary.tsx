import React from 'react';
import { Screen, Notice } from './ui';

type Props = { children: React.ReactNode; message: string };
type State = { error: boolean };

/** Vangt een kapotte query (bijv. ontbrekende staff.whoami) zodat het scherm niet leeg crasht. */
export class ScreenErrorBoundary extends React.Component<Props, State> {
  state: State = { error: false };
  static getDerivedStateFromError(): State { return { error: true }; }
  render() {
    if (this.state.error) {
      return (
        <Screen>
          <Notice kind="danger">{this.props.message}</Notice>
        </Screen>
      );
    }
    return this.props.children;
  }
}
