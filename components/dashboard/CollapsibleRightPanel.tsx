'use client';

import React, { useState } from 'react';
import CollapsibleLeftFilterPanel from '@/components/dashboard/CollapsibleLeftFilterPanel';
import CollapsibleRightInspectorPanel from '@/components/dashboard/CollapsibleRightInspectorPanel';

type LeftProps = React.ComponentProps<typeof CollapsibleLeftFilterPanel>;
type RightProps = React.ComponentProps<typeof CollapsibleRightInspectorPanel>;

export default function CollapsibleRightPanel({
  isOpen,
  leftProps,
  rightProps,
  children,
}: {
  isOpen: boolean;
  leftProps?: LeftProps;
  rightProps?: RightProps;
  children?: React.ReactNode;
}) {
  const [open] = useState(isOpen);

  return (
    <div className="right-panel">
      {open && (
        <>
          {leftProps && <CollapsibleLeftFilterPanel {...leftProps} />}
          {rightProps && <CollapsibleRightInspectorPanel {...rightProps} />}
          {children}
        </>
      )}
    </div>
  );
}