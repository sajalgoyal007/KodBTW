import React from 'react';
import { getAccountConnectablePlatforms } from '../../config/platformCapabilities';
import { ShieldCheck, Activity, BarChart2, Layers } from 'lucide-react';

export const TrustStrip: React.FC = () => {
  return (
    <div className="kod-trust-strip" aria-label="Product capabilities and platform coverage">
      <div className="kod-trust-container">
        {/* Core Capabilities */}
        <div className="kod-trust-item">
          <Activity size={17} className="kod-trust-icon" />
          <span>Multi-Platform Coding Activity</span>
        </div>

        <div className="kod-trust-item">
          <Layers size={17} className="kod-trust-icon" />
          <span>Unified Developer Profile</span>
        </div>

        <div className="kod-trust-item">
          <BarChart2 size={17} className="kod-trust-icon" />
          <span>Difficulty & Trajectory Analytics</span>
        </div>

        <div className="kod-trust-item">
          <ShieldCheck size={17} className="kod-trust-icon" />
          <span>Deterministic Snapshot Data</span>
        </div>

        {/* Supported Platform Sources */}
        <div className="kod-trust-platforms">
          <span style={{ fontSize: '0.72rem', color: 'var(--kod-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Platform coverage:
          </span>
          {getAccountConnectablePlatforms().map((platform) => (
            <span key={platform.id} className="kod-trust-badge">
              {platform.displayName}{!platform.liveStatisticsAvailable && ' · link only'}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
