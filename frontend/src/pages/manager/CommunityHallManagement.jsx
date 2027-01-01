import React, { useEffect, useMemo, useState } from 'react';
import { Building2, CheckCircle2, ImagePlus, MapPin, Save, Users } from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';
import Header from '../../components/layout/Header';
import { hallService } from '../../api/services';

const CommunityHallManagement = () => {
  const [setup, setSetup] = useState(null);
  const [communityForm, setCommunityForm] = useState({ location: '', managerName: '' });
  const [blockId, setBlockId] = useState('');
  const [hallType, setHallType] = useState('SMALL');
  const [hallForm, setHallForm] = useState({ name: '', location: '', capacity: '500', images: '' });
  const [loading, setLoading] = useState(true);
  const [savingCommunity, setSavingCommunity] = useState(false);
  const [savingHall, setSavingHall] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const blockHalls = useMemo(() => {
    const grouped = new Map();
    (setup?.blocks || []).forEach((block) => {
      grouped.set(block._id, (setup.halls || []).filter((hall) => hall.block?._id === block._id));
    });
    return grouped;
  }, [setup]);

  const loadSetup = async () => {
    const data = await hallService.getManagement();
    setSetup(data);
    setCommunityForm({
      location: data.community.location || '',
      managerName: data.community.managerName || '',
    });
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    hallService.getManagement()
      .then((data) => {
        if (!active) return;
        setSetup(data);
        setCommunityForm({
          location: data.community.location || '',
          managerName: data.community.managerName || '',
        });
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Could not load community setup.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const saveCommunity = async (event) => {
    event.preventDefault();
    setSavingCommunity(true);
    setError('');
    setNotice('');
    try {
      const result = await hallService.updateCommunity(communityForm);
      setSetup((current) => ({ ...current, community: { ...current.community, ...result.community } }));
      setNotice('Community details updated.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update community details.');
    } finally {
      setSavingCommunity(false);
    }
  };

  const saveHall = async (event) => {
    event.preventDefault();
    if (!blockId || !hallForm.name.trim() || !hallForm.location.trim() || !hallForm.capacity) {
      setError('Complete the block, hall name, location, and capacity fields.');
      return;
    }
    setSavingHall(true);
    setError('');
    setNotice('');
    try {
      await hallService.create({
        blockId,
        hallType,
        name: hallForm.name.trim(),
        location: hallForm.location.trim(),
        capacity: Number(hallForm.capacity),
        images: hallForm.images.split(',').map((image) => image.trim()).filter(Boolean),
      });
      await loadSetup();
      setHallForm({ name: '', location: '', capacity: hallType === 'SMALL' ? '500' : '', images: '' });
      setNotice(`${hallType === 'SMALL' ? 'Small' : 'Big'} hall added to the selected block.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not add this hall.');
    } finally {
      setSavingHall(false);
    }
  };

  const activateHall = async (hall) => {
    setError('');
    setNotice('');
    try {
      await hallService.update(hall._id, { isActive: true });
      await loadSetup();
      setNotice(`${hall.name} is active again.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not activate this hall.');
    }
  };

  const changeHallType = (nextType) => {
    setHallType(nextType);
    setHallForm((current) => ({
      ...current,
      capacity: nextType === 'SMALL' ? '500' : '',
    }));
  };

  return (
    <PageContainer>
      <Header />
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="rounded-3xl bg-gradient-to-r from-[#542612] to-[#75432B] p-6 text-white shadow-lg sm:p-8">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15"><Building2 className="h-6 w-6" /></div>
            <div>
              <h1 className="font-serif text-2xl font-bold sm:text-3xl">Community and hall setup</h1>
              <p className="mt-1 text-sm text-white/75">Maintain your community details and one small and one big hall for every block.</p>
            </div>
          </div>
        </div>

        {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
        {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800"><CheckCircle2 className="h-4 w-4" />{notice}</div>}

        {loading ? (
          <div className="rounded-2xl bg-white p-8 text-center text-sm text-[#542612]/60">Loading setup…</div>
        ) : setup ? (
          <>
            <section className="rounded-2xl border border-[#542612]/10 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center gap-2">
                <MapPin className="h-5 w-5 text-[#542612]" />
                <h2 className="font-serif text-xl font-bold">Community details</h2>
              </div>
              <form onSubmit={saveCommunity} className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-bold">Community name
                  <input value={setup.community.name} readOnly className="mt-1.5 w-full rounded-xl border border-[#542612]/15 bg-[#F7F0DF]/50 px-3 py-2.5 text-sm" />
                </label>
                <label className="text-xs font-bold">Community code
                  <input value={setup.community.code} readOnly className="mt-1.5 w-full rounded-xl border border-[#542612]/15 bg-[#F7F0DF]/50 px-3 py-2.5 text-sm" />
                </label>
                <label className="text-xs font-bold">Location
                  <input required value={communityForm.location} onChange={(event) => setCommunityForm({ ...communityForm, location: event.target.value })} className="mt-1.5 w-full rounded-xl border border-[#542612]/20 px-3 py-2.5 text-sm" />
                </label>
                <label className="text-xs font-bold">Community contact name
                  <input required value={communityForm.managerName} onChange={(event) => setCommunityForm({ ...communityForm, managerName: event.target.value })} className="mt-1.5 w-full rounded-xl border border-[#542612]/20 px-3 py-2.5 text-sm" />
                </label>
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#542612]/65 sm:col-span-2">
                  <span className="inline-flex items-center gap-1.5"><Building2 className="h-4 w-4" />{setup.community.totalBlocks} blocks</span>
                  <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4" />{setup.community.totalFlats} flats</span>
                </div>
                <div className="sm:col-span-2">
                  <button type="submit" disabled={savingCommunity} className="inline-flex items-center gap-2 rounded-xl bg-[#542612] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
                    <Save className="h-4 w-4" />{savingCommunity ? 'Saving…' : 'Save community details'}
                  </button>
                </div>
              </form>
            </section>

            <section className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
              <div className="space-y-3">
                <div>
                  <h2 className="font-serif text-xl font-bold">Halls by block</h2>
                  <p className="mt-1 text-xs text-[#542612]/65">Each block needs one small hall (fixed capacity 500) and one big hall.</p>
                </div>
                {setup.blocks.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#542612]/20 bg-white p-6 text-sm text-[#542612]/65">No blocks are configured for this community yet. Ask an administrator to add the blocks first.</div>
                ) : setup.blocks.map((block) => {
                  const halls = blockHalls.get(block._id) || [];
                  return (
                    <article key={block._id} className="rounded-2xl border border-[#542612]/10 bg-white p-4 shadow-sm">
                      <h3 className="font-serif text-lg font-bold">{block.name || block.blockNumber}</h3>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {['SMALL', 'BIG'].map((type) => {
                          const hall = halls.find((item) => item.hallType === type);
                          return (
                            <div key={type} className={`rounded-xl border p-3 ${hall ? 'border-[#542612]/10 bg-[#F7F0DF]/40' : 'border-dashed border-amber-400 bg-amber-50/60'}`}>
                              <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#542612]/55">{type === 'SMALL' ? 'Small community hall' : 'Big hall'}</p>
                              {hall ? (
                                <>
                                  <p className="mt-1 text-sm font-bold">{hall.name}</p>
                                  <p className="mt-1 text-xs text-[#542612]/65">Capacity {hall.capacity} · {hall.isActive ? 'Active' : 'Inactive'}</p>
                                  {!hall.isActive && <button type="button" onClick={() => activateHall(hall)} className="mt-2 text-xs font-bold text-[#542612] underline">Reactivate hall</button>}
                                </>
                              ) : (
                                <p className="mt-1 text-xs font-semibold text-amber-800">Hall not added yet</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="h-fit rounded-2xl border border-[#542612]/10 bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-5 flex items-center gap-2">
                  <ImagePlus className="h-5 w-5 text-[#542612]" />
                  <h2 className="font-serif text-xl font-bold">Add a block hall</h2>
                </div>
                <form onSubmit={saveHall} className="space-y-4">
                  <label className="block text-xs font-bold">Block
                    <select required value={blockId} onChange={(event) => {
                      const nextBlockId = event.target.value;
                      const block = setup.blocks.find((item) => item._id === nextBlockId);
                      setBlockId(nextBlockId);
                      setHallForm((current) => ({ ...current, location: block?.name || '' }));
                    }} className="mt-1.5 w-full rounded-xl border border-[#542612]/20 bg-white px-3 py-2.5 text-sm">
                      <option value="">Select block</option>
                      {setup.blocks.map((block) => <option key={block._id} value={block._id}>{block.name || block.blockNumber}</option>)}
                    </select>
                  </label>
                  <label className="block text-xs font-bold">Hall type
                    <select value={hallType} onChange={(event) => changeHallType(event.target.value)} className="mt-1.5 w-full rounded-xl border border-[#542612]/20 bg-white px-3 py-2.5 text-sm">
                      <option value="SMALL">Small community hall</option>
                      <option value="BIG">Big hall</option>
                    </select>
                  </label>
                  <label className="block text-xs font-bold">Hall name
                    <input required value={hallForm.name} onChange={(event) => setHallForm({ ...hallForm, name: event.target.value })} placeholder="e.g. Block A Small Hall" className="mt-1.5 w-full rounded-xl border border-[#542612]/20 px-3 py-2.5 text-sm" />
                  </label>
                  <label className="block text-xs font-bold">Location
                    <input required value={hallForm.location} onChange={(event) => setHallForm({ ...hallForm, location: event.target.value })} placeholder="e.g. Block A clubhouse" className="mt-1.5 w-full rounded-xl border border-[#542612]/20 px-3 py-2.5 text-sm" />
                  </label>
                  <label className="block text-xs font-bold">Capacity
                    <input required min="1" type="number" value={hallForm.capacity} readOnly={hallType === 'SMALL'} onChange={(event) => setHallForm({ ...hallForm, capacity: event.target.value })} className="mt-1.5 w-full rounded-xl border border-[#542612]/20 px-3 py-2.5 text-sm read-only:bg-[#F7F0DF]/50" />
                    {hallType === 'SMALL' && <span className="mt-1 block text-[10px] font-medium text-[#542612]/55">Small hall capacity is fixed at 500.</span>}
                  </label>
                  <label className="block text-xs font-bold">Image URLs (comma-separated, optional)
                    <input value={hallForm.images} onChange={(event) => setHallForm({ ...hallForm, images: event.target.value })} placeholder="https://…" className="mt-1.5 w-full rounded-xl border border-[#542612]/20 px-3 py-2.5 text-sm" />
                  </label>
                  <button type="submit" disabled={savingHall || setup.blocks.length === 0} className="w-full rounded-xl bg-[#542612] px-4 py-3 text-sm font-bold text-white disabled:opacity-60">
                    {savingHall ? 'Adding hall…' : 'Add hall to block'}
                  </button>
                </form>
              </div>
            </section>
          </>
        ) : null}
      </div>
    </PageContainer>
  );
};

export default CommunityHallManagement;
