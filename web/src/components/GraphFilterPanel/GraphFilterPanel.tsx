/**
 * Graph Filter Panel — Minimal inline controls with orphan count.
 */

import { memo } from 'react';

interface GraphFilterPanelProps {
	minWeight: number;
	onMinWeightChange: (weight: number) => void;
	nodeCount: number;
	edgeCount: number;
	orphanCount: number;
	onReset: () => void;
}

function GraphFilterPanelInner({
	minWeight,
	onMinWeightChange,
	nodeCount,
	edgeCount,
	orphanCount,
	onReset,
}: GraphFilterPanelProps) {
	return (
		<div
			className="absolute left-1/2 top-4 z-40 flex -translate-x-1/2 flex-wrap items-center justify-center gap-x-4 gap-y-1.5 rounded-full px-3.5 py-1.5"
			style={{
				pointerEvents: 'auto',
				backgroundColor: 'var(--surface-floating)',
				border: '1px solid var(--border-subtle)',
				boxShadow: 'var(--shadow-sm)',
				backdropFilter: 'blur(12px)',
				WebkitBackdropFilter: 'blur(12px)',
			}}
		>
			{/* Stats */}
			<span
				className="text-[11px] font-mono select-none"
				style={{ color: 'var(--foreground-muted)' }}
			>
				{nodeCount}n&thinsp;/&thinsp;{edgeCount}e
				{orphanCount > 0 && (
					<>
						&ensp;&middot;&ensp;
						<span style={{ opacity: 0.6 }}>{orphanCount} solo</span>
					</>
				)}
			</span>

			{/* Weight slider */}
			<label className="flex items-center gap-2 cursor-pointer">
				<span
					className="text-[11px] select-none whitespace-nowrap"
					style={{ color: 'var(--foreground-muted)' }}
				>
					min {minWeight}
				</span>
				<input
					type="range"
					min={1}
					max={5}
					value={minWeight}
					onChange={(e) => onMinWeightChange(Number(e.target.value))}
					className="w-20 h-1 rounded-full appearance-none cursor-pointer accent-[var(--accent-primary)]"
					style={{ background: 'var(--border-default)' }}
				/>
			</label>

			{/* Reset — only show when not at default */}
			{minWeight !== 1 && (
				<button
					onClick={onReset}
					className="text-[11px] hover:underline transition-colors"
					style={{ color: 'var(--foreground-muted)' }}
				>
					reset
				</button>
			)}
		</div>
	);
}

export const GraphFilterPanel = memo(GraphFilterPanelInner);
