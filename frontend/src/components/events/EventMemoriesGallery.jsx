import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ImagePlus, Images, Trash2, Upload, X } from 'lucide-react';
import { eventService } from '../../api/services';
import { getMediaUrl } from '../../utils/media';
import EmptyState from '../common/EmptyState';

const EventMemoriesGallery = ({ focusEventId }) => {
  const inputRef = useRef(null);
  const previewsRef = useRef(new Set());
  const [eventGroups, setEventGroups] = useState(null);
  const [error, setError] = useState('');
  const [targetEvent, setTargetEvent] = useState(null);
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [lightbox, setLightbox] = useState(null);

  const refreshMemories = useCallback(async () => {
    try {
      setEventGroups(await eventService.getMemories());
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load event memories.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    eventService.getMemories()
      .then((groups) => {
        if (active) setEventGroups(groups);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Could not load event memories.');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => () => {
    previewsRef.current.forEach((preview) => URL.revokeObjectURL(preview));
  }, []);

  useEffect(() => {
    if (!focusEventId) return;
    document.querySelector(`[data-event-group="${focusEventId}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [focusEventId, eventGroups]);

  const releasePreview = (preview) => {
    URL.revokeObjectURL(preview);
    previewsRef.current.delete(preview);
  };
  const loadedEventGroups = eventGroups || [];
  const loading = eventGroups === null && !error;

  const removeSelectedFile = (fileName, lastModified) => {
    setFiles((current) => {
      const removed = current.find((item) => item.file.name === fileName && item.file.lastModified === lastModified);
      if (removed) releasePreview(removed.preview);
      return current.filter((item) => item.file.name !== fileName || item.file.lastModified !== lastModified);
    });
  };

  const chooseFiles = (event) => {
    const selected = Array.from(event.target.files || []);
    event.target.value = '';
    const validFiles = selected.filter((file) =>
      ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 5 * 1024 * 1024
    );
    const availableCount = Math.max(0, 10 - files.length);
    if (validFiles.length !== selected.length) {
      setError('Only JPG, PNG, or WEBP images up to 5MB each are allowed.');
    } else if (validFiles.length > availableCount) {
      setError('You can select at most 10 photos per upload.');
    } else {
      setError('');
    }
    setFiles((current) => [
      ...current,
      ...validFiles.slice(0, availableCount).map((file) => ({
        file,
        preview: (() => {
          const preview = URL.createObjectURL(file);
          previewsRef.current.add(preview);
          return preview;
        })(),
      })),
    ]);
  };

  const openFilePicker = (eventItem) => {
    files.forEach((item) => releasePreview(item.preview));
    setTargetEvent(eventItem);
    setFiles([]);
    setError('');
    inputRef.current?.click();
  };

  const uploadFiles = async () => {
    if (!targetEvent || !files.length) return;
    setUploading(true);
    setError('');
    const formData = new FormData();
    files.forEach(({ file }) => formData.append('images', file));
    try {
      await eventService.uploadMemories(targetEvent._id, formData);
      files.forEach((item) => releasePreview(item.preview));
      setFiles([]);
      setTargetEvent(null);
      await refreshMemories();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not upload these photos.');
    } finally {
      setUploading(false);
    }
  };

  const deletePhoto = async (eventItem, photo) => {
    if (!window.confirm('Delete this event photo?')) return;
    setError('');
    try {
      await eventService.deleteMemory(eventItem._id, photo._id);
      await refreshMemories();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete this photo.');
    }
  };

  return (
    <div className="space-y-6">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        onChange={chooseFiles}
        className="hidden"
      />
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-bold text-[#542612]">Event memories</h2>
          <p className="mt-1 text-xs text-[#542612]/65">Photos shared from completed community events.</p>
        </div>
        <Images className="h-5 w-5 text-[#542612]" />
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

      {targetEvent && files.length > 0 && (
        <section className="rounded-2xl border border-[#542612]/15 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-bold text-[#542612]">Preview photos for {targetEvent.title}</h3>
              <p className="mt-1 text-xs text-[#542612]/60">{files.length} of 10 selected · Max 5MB each</p>
            </div>
            <button type="button" onClick={() => { files.forEach((item) => releasePreview(item.preview)); setFiles([]); setTargetEvent(null); }} aria-label="Close photo preview" className="rounded-lg p-1.5 hover:bg-[#F7F0DF]"><X className="h-4 w-4" /></button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {files.map(({ file, preview }) => (
              <div key={`${file.name}-${file.lastModified}`} className="group relative aspect-square overflow-hidden rounded-xl bg-[#F7F0DF]">
                <img src={preview} alt={`Preview ${file.name}`} className="h-full w-full object-cover" />
                <button type="button" onClick={() => removeSelectedFile(file.name, file.lastModified)} aria-label={`Remove ${file.name}`} className="absolute right-2 top-2 rounded-full bg-red-600 p-1.5 text-white opacity-90 hover:bg-red-700">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
          <button type="button" disabled={uploading} onClick={uploadFiles} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#542612] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
            <Upload className="h-4 w-4" />{uploading ? 'Uploading…' : `Upload ${files.length} ${files.length === 1 ? 'photo' : 'photos'}`}
          </button>
        </section>
      )}

      {loading ? (
        <div className="rounded-2xl bg-white p-8 text-center text-sm text-[#542612]/60">Loading event memories…</div>
      ) : loadedEventGroups.length === 0 ? (
        <EmptyState icon={Images} title="No completed events yet" description="Event memories will appear here after community events are completed." />
      ) : (
        <div className="space-y-7">
          {loadedEventGroups.map((eventItem) => (
            <section key={eventItem._id} data-event-group={eventItem._id} className="rounded-2xl border border-[#542612]/10 bg-white p-4 shadow-sm sm:p-5">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-serif text-lg font-bold text-[#542612]">{eventItem.title}</h3>
                  <p className="mt-1 text-xs text-[#542612]/60">{new Date(eventItem.date).toLocaleDateString()} · {eventItem.photos.length} {eventItem.photos.length === 1 ? 'photo' : 'photos'}</p>
                </div>
                {eventItem.canUpload && (
                  <button type="button" onClick={() => openFilePicker(eventItem)} className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-[#542612]/20 px-3.5 py-2 text-xs font-bold text-[#542612] hover:bg-[#F7F0DF]">
                    <ImagePlus className="h-4 w-4" /> Add Memories
                  </button>
                )}
              </div>
              {eventItem.photos.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#542612]/15 bg-[#F7F0DF]/40 p-8 text-center text-sm text-[#542612]/60">
                  No memories uploaded for this event yet.
                  {eventItem.canUpload && <span className="block mt-1">Add memories to start this event gallery.</span>}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {eventItem.photos.map((photo) => (
                    <div key={photo._id} className="group relative overflow-hidden rounded-xl bg-[#F7F0DF]">
                      <div className="relative aspect-square">
                        <button type="button" onClick={() => setLightbox({ event: eventItem, photo })} className="h-full w-full" aria-label={`View photo from ${eventItem.title}`}>
                          <img src={getMediaUrl(photo.imageUrl)} alt={`Memory from ${eventItem.title}`} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                        </button>
                        {eventItem.canManage && (
                          <button type="button" onClick={() => deletePhoto(eventItem, photo)} aria-label="Delete event photo" className="absolute right-2 top-2 rounded-full bg-red-600 p-2 text-white opacity-90 shadow hover:bg-red-700">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="truncate px-2 py-2 text-[10px] font-semibold text-[#542612]/75">
                        {photo.uploadedBy?.name || 'Resident'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {lightbox && (
        <div role="dialog" aria-modal="true" aria-label="Event photo" onClick={() => setLightbox(null)} className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-4">
          <button type="button" aria-label="Close photo" onClick={() => setLightbox(null)} className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"><X className="h-5 w-5" /></button>
          <div onClick={(event) => event.stopPropagation()} className="max-h-full max-w-6xl text-center">
            <img src={getMediaUrl(lightbox.photo.imageUrl)} alt={`Memory from ${lightbox.event.title}`} className="mx-auto max-h-[80vh] max-w-full rounded-xl object-contain" />
            <p className="mt-3 text-sm font-semibold text-white">{lightbox.event.title} · {new Date(lightbox.event.date).toLocaleDateString()}</p>
            <p className="mt-1 text-xs text-white/75">
              {lightbox.photo.uploadedBy?.name || 'Resident'} · {new Date(lightbox.photo.createdAt).toLocaleString()}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default EventMemoriesGallery;
