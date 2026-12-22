import { useMemo } from 'react';
import type { PendingBinaryUpload } from '../lib/storage';
import { createStarMapTemplate, type FactionRecord, type TalentTreeDef } from '../types/schema';
import { buildStarSectors } from './talent/graph';
import { TalentGraphCanvas } from './TalentGraphCanvas';
import { PageHeader } from './ui';

/** 全職業通用的五象限勢力星盤頁 */
export function StarMapPage({
  starMap,
  factions,
  isEditorMode,
  pendingUploads,
  onQueueUpload,
  onUpdateStarMap,
}: {
  starMap?: TalentTreeDef;
  factions: FactionRecord[];
  isEditorMode: boolean;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
  onUpdateStarMap: (next: TalentTreeDef) => void;
}) {
  const sectors = useMemo(() => buildStarSectors(factions), [factions]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Faction Constellation"
        title="勢力星盤"
        description="全職業通用的局外養成。菱形是永久解鎖，不佔星槽；圓形是星槽後勤，出發前在有限槽位內自由搭配。英雄祝福卡預設全部進局內卡池，不用在這裡解鎖。"
      />
      <TalentGraphCanvas
        tree={starMap}
        layout="starMap"
        accentColor="#38bdf8"
        title="五象限星盤"
        isEditorMode={isEditorMode}
        sectors={sectors}
        pendingUploads={pendingUploads}
        onQueueUpload={onQueueUpload}
        onCreateTemplate={() => createStarMapTemplate(factions)}
        onChange={onUpdateStarMap}
      />
    </div>
  );
}
