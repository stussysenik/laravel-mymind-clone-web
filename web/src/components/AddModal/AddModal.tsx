/**
 * MyMind Clone - Add Modal Component
 *
 * Refactored with Effect.ts for robust data handling.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { X, Image as ImageIcon, Loader2, Globe, Sparkles, Upload, ArrowUp } from 'lucide-react';
import { useMutation } from '@redwoodjs/web';
import { getPlatformInfo } from 'src/lib/platforms';
import { useLocalAI } from 'src/lib/local-ai';
import { posthog } from 'src/lib/posthog';
import { useToast } from 'src/components/Toast/Toast';

import { Effect } from 'effect'
import { CardService, CardServiceLive } from 'src/lib/effectCards'

const SAVE_CARD_MUTATION = gql`
  mutation SaveCard($input: SaveCardInput!) {
    saveCard(input: $input) {
      id
      userId
      title
      content
      type
      url
      imageUrl
      metadata
      tags
      createdAt
      updatedAt
    }
  }
`

type Mode = 'auto' | 'link' | 'note' | 'image';

interface AddModalProps {
	isOpen: boolean;
	onClose: () => void;
}

export function AddModal({ isOpen, onClose }: AddModalProps) {
	const localAI = useLocalAI();
	const { showToast } = useToast();
	const [saveCardMutation] = useMutation(SAVE_CARD_MUTATION);

	// Effect-based save pipeline
	const runSaveCard = (input: any) => 
		Effect.runPromise(
			Effect.provide(
				CardService.pipe(
					Effect.flatMap(service => service.saveCard(input)),
					Effect.tap(() => Effect.sync(() => showToast('Saved to your mind', 'success'))),
					Effect.catchAll(err => {
						console.error('[AddModal] Save Error:', err);
						return Effect.fail(err);
					})
				),
				CardServiceLive
			)
		)

	const [content, setContent] = useState('');
	const [mode, setMode] = useState<Mode>('auto');
	const [imageFile, setImageFile] = useState<File | null>(null);
	const [imagePreview, setImagePreview] = useState<string | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'enriching'>('idle');
	const [error, setError] = useState<string | null>(null);
	const [isDragOver, setIsDragOver] = useState(false);
	const [isVanishing, setIsVanishing] = useState(false);

	const textareaRef = useRef<HTMLTextAreaElement>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const vanishAndClose = useCallback(() => {
		setIsVanishing(true);
		setTimeout(() => {
			setIsVanishing(false);
			onClose();
		}, 150);
	}, [onClose]);

	useEffect(() => {
		if (imageFile) { setMode('image'); return; }
		const trimmed = content.trim();
		if (/^https?:\/\/[^\s]+$/i.test(trimmed) || /^[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(\/[^\s]*)?$/.test(trimmed)) {
			setMode('link');
		} else if (trimmed.length > 0) {
			setMode('note');
		} else {
			setMode('auto');
		}
	}, [content, imageFile]);

	useEffect(() => {
		if (isOpen) setTimeout(() => textareaRef.current?.focus(), 100);
	}, [isOpen]);

	useEffect(() => {
		if (!isOpen) {
			setContent('');
			setImageFile(null);
			setImagePreview(null);
			setError(null);
			setMode('auto');
			setSaveStatus('idle');
		}
	}, [isOpen]);

	const handleImageFile = (file: File) => {
		if (!file.type.startsWith('image/')) { setError('Please select an image file'); return; }
		setImageFile(file);
		const reader = new FileReader();
		reader.onload = (e) => setImagePreview(e.target?.result as string);
		reader.readAsDataURL(file);
	};

	const handleSubmit = useCallback(async () => {
		if (isSubmitting) return;
		let finalContent = content.trim();
		if (mode === 'auto' && !finalContent && !imagePreview) return;

		setIsSubmitting(true);
		setSaveStatus('saving');
		setError(null);

		try {
			let input: any = {};
			if (mode === 'image' && imagePreview) {
				input = { type: 'image', title: imageFile?.name || 'Uploaded Image', imageUrl: imagePreview };
			} else if (mode === 'link' || (mode === 'auto' && /^(http|\w+\.)/.test(finalContent))) {
				if (!/^https?:\/\//i.test(finalContent)) finalContent = 'https://' + finalContent;
				input = { url: finalContent, type: 'website' };
			} else {
				const lines = finalContent.split('\n');
				input = { type: 'note', title: lines[0].slice(0, 50), content: finalContent };
			}

			// Effect Pipeline Execution
			const savedCard = await runSaveCard(input);

			posthog?.capture('card_saved', { mode, type: savedCard.type })
			vanishAndClose();
			window.dispatchEvent(new CustomEvent('card-saved', { detail: savedCard }));
		} catch (err: any) {
			setError(err.message || 'Something went wrong');
		} finally {
			setIsSubmitting(false);
		}
	}, [content, mode, imageFile, imagePreview, isSubmitting, runSaveCard, vanishAndClose]);

	if (!isOpen) return null;

	return (
		<>
			<div className={`fixed inset-0 z-[60] bg-black/60 backdrop-blur-md ${isVanishing ? 'opacity-0' : 'opacity-100'} transition-opacity`} onClick={onClose} />
			<div className={`fixed inset-x-4 top-[15%] z-[70] mx-auto max-w-2xl bg-white rounded-2xl shadow-2xl p-6 ${isVanishing ? 'scale-95 opacity-0' : 'scale-100 opacity-100'} transition-all`}>
				<textarea
					ref={textareaRef}
					value={content}
					onChange={(e) => setContent(e.target.value)}
					placeholder="Save something to your mind..."
					className="w-full text-2xl font-serif border-none focus:ring-0 resize-none"
					rows={4}
				/>
				<div className="flex justify-between items-center mt-4">
					<button onClick={() => fileInputRef.current?.click()} className="p-2 gray hover-blue"><ImageIcon size={20}/></button>
					<input ref={fileInputRef} type="file" className="dn" accept="image/*" onChange={(e) => e.target.files?.[0] && handleImageFile(e.target.files[0])} />
					<button 
						onClick={handleSubmit} 
						disabled={isSubmitting || (!content.trim() && !imagePreview)}
						className="bg-blue white ph4 pv2 br-pill bn fw6 pointer hover-bg-dark-blue disabled-bg-gray"
					>
						{isSubmitting ? 'Saving...' : 'Save to Brain'}
					</button>
				</div>
				{error && <p className="red f7 mt2">{error}</p>}
			</div>
		</>
	);
}

export default AddModal;
