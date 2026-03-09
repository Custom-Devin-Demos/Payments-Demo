import { type ReactNode } from 'react';
import './Frame.css';

interface FrameProps {
  children: ReactNode;
}

export default function Frame({ children }: FrameProps) {
  return (
    <div className="frame">
      <div className="column1">
        <h1>FPV Drone</h1>
        <img className="image" alt="A FPV Drone" src="/drone.jpeg" />
        <h2>&pound;250.00</h2>
      </div>
      <div className="column2">{children}</div>
    </div>
  );
}
