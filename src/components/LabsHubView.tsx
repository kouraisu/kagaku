import React from 'react';
import { LabKind } from '../types/chemistry';
import { CationSeparationLab } from './labs/CationSeparationLab';
import { GasEquilibriumLab } from './labs/GasEquilibriumLab';
import { OrganicMapLab } from './labs/OrganicMapLab';
import { TitrationLab } from './labs/TitrationLab';

interface LabsHubViewProps {
  activeLab: LabKind;
  onSelectLab: (lab: LabKind) => void;
}

const LAB_TABS: { id: LabKind; fieldLabel: string; title: string }[] = [
  { id: 'gas-equilibrium', fieldLabel: '理論', title: '気体・平衡シミュレーター' },
  { id: 'titration', fieldLabel: '理論', title: '中和滴定曲線ラボ' },
  { id: 'cation-separation', fieldLabel: '無機', title: '陽イオン系統分離ベンチ' },
  { id: 'organic-map', fieldLabel: '有機', title: '有機反応経路マップ' },
];

export const LabsHubView: React.FC<LabsHubViewProps> = ({
  activeLab,
  onSelectLab,
}) => {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              インタラクティブ体験ラボ
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              パラメータ操作や試薬の添加を通じて、理論・無機・有機の重要法則を視覚的に定着させます。
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="体験ラボ一覧"
          className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"
        >
          {LAB_TABS.map((tab) => {
            const active = activeLab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectLab(tab.id)}
                className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-sky-600 bg-sky-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-medium text-slate-500">
                  {tab.fieldLabel}化学
                </div>
                <div
                  className={`mt-0.5 text-sm font-semibold ${
                    active ? 'text-sky-900' : 'text-slate-900'
                  }`}
                >
                  {tab.title}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {activeLab === 'gas-equilibrium' && <GasEquilibriumLab />}
      {activeLab === 'titration' && <TitrationLab />}
      {activeLab === 'cation-separation' && <CationSeparationLab />}
      {activeLab === 'organic-map' && <OrganicMapLab />}
    </div>
  );
};
