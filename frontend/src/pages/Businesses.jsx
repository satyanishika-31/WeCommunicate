import React, { useState, useEffect } from 'react';
import { Store, Plus, Search, Tag, Phone, Star, MessageSquare, Send, Pause, Play, Trash2, Edit3 } from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Header from '../components/layout/Header';
import BusinessCard from '../components/businesses/BusinessCard';
import OpenBusinessModal from '../components/businesses/OpenBusinessModal';
import EditBusinessModal from '../components/businesses/EditBusinessModal';
import Modal from '../components/common/Modal';
import Button from '../components/common/Button';
import Avatar from '../components/common/Avatar';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import { businessService } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { getMediaUrl } from '../utils/media';

const categories = [
  { id: 'ALL', label: 'All Services' },
  { id: 'BAKING', label: 'Home Bakers' },
  { id: 'TUITION', label: 'Tutors & Coaching' },
  { id: 'TAILORING', label: 'Tailors & Fashion' },
  { id: 'BEAUTY', label: 'Beauty Services' },
  { id: 'FITNESS', label: 'Fitness Trainers' },
  { id: 'ART', label: 'Artists & Crafts' },
  { id: 'FOOD', label: 'Food & Catering' },
];

const getBusinessPhone = (business) => business.contact || business.owner?.phone || '';

const Businesses = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [businesses, setBusinesses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [openModal, setOpenModal] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingBusiness, setEditingBusiness] = useState(null);
  const [viewBusiness, setViewBusiness] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [businessActionError, setBusinessActionError] = useState('');
  const [isUpdatingBusiness, setIsUpdatingBusiness] = useState(false);

  const fetchBusinesses = async () => {
    setLoading(true);
    const data = await businessService.getAll();
    setBusinesses(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchBusinesses();
  }, []);

  const handleAddReview = async (event) => {
    event.preventDefault();
    if (!viewBusiness || !reviewComment.trim()) {
      setReviewError('Please add a comment before submitting.');
      return;
    }

    setIsSubmittingReview(true);
    setReviewError('');
    const result = await businessService.addReview(
      viewBusiness._id,
      { rating: reviewRating, comment: reviewComment.trim() },
      user
    );
    setIsSubmittingReview(false);

    if (!result.success) {
      setReviewError(result.message || 'Unable to add your review.');
      return;
    }

    setViewBusiness(result.business);
    setBusinesses((current) =>
      current.map((business) => business._id === result.business._id ? result.business : business)
    );
    setReviewComment('');
    setReviewRating(5);
  };

  const canManageBusiness = (business) => {
    if (!business || !user) return false;
    const ownerId = (business.owner?._id || business.owner || '').toString();
    const userId = (user._id || user.id || '').toString();
    const isOwner = Boolean(ownerId && userId && ownerId === userId);
    return !isAdmin && (isOwner || ['BLOCK_MANAGER', 'COMMUNITY_HEAD'].includes(user.role));
  };

  const isBusinessOwner = (business) => {
    if (!business || !user) return false;
    const ownerId = (business.owner?._id || business.owner || '').toString();
    const userId = (user._id || user.id || '').toString();
    return !isAdmin && Boolean(ownerId && userId && ownerId === userId);
  };

  const handleBusinessStatusChange = async () => {
    if (!viewBusiness) return;
    setIsUpdatingBusiness(true);
    setBusinessActionError('');
    try {
      const isPaused = viewBusiness.status === 'PAUSED';
      const nextStatus = isPaused ? 'ACTIVE' : 'PAUSED';
      const action = isPaused ? 'resume' : 'pause';
      const result = await businessService.updateStatus(viewBusiness._id, nextStatus, action);
      if (!result.success || !result.business) {
        throw new Error(result.message || 'Unable to update business status.');
      }
      const updated = {
        ...viewBusiness,
        ...result.business,
        owner: (result.business.owner && typeof result.business.owner === 'object')
          ? result.business.owner
          : viewBusiness.owner,
      };
      setViewBusiness(updated);
      setBusinesses((current) =>
        current.map((b) => (b._id === updated._id ? updated : b))
      );
    } catch (error) {
      setBusinessActionError(error.response?.data?.message || error.message || 'Unable to update business status.');
    } finally {
      setIsUpdatingBusiness(false);
    }
  };

  const handleBusinessUpdated = (updatedBusiness) => {
    setViewBusiness((current) => (current && current._id === updatedBusiness._id ? updatedBusiness : current));
    setEditingBusiness(updatedBusiness);
    setBusinesses((current) =>
      current.map((b) => (b._id === updatedBusiness._id ? updatedBusiness : b))
    );
  };

  const handleDeleteBusiness = async (targetIdOrEvent) => {
    const targetId = typeof targetIdOrEvent === 'string' ? targetIdOrEvent : null;
    const bToDelete = targetId
      ? businesses.find((b) => b._id === targetId) || viewBusiness || editingBusiness
      : viewBusiness || editingBusiness;
    if (!bToDelete) return;
    if (!window.confirm(`Delete "${bToDelete.businessName}"? This cannot be undone.`)) return;

    setIsUpdatingBusiness(true);
    setBusinessActionError('');
    try {
      const result = await businessService.delete(bToDelete._id);
      if (!result.success) {
        throw new Error(result.message || 'Unable to delete business.');
      }
      setBusinesses((current) => current.filter((b) => b._id !== bToDelete._id));
      if (viewBusiness && viewBusiness._id === bToDelete._id) setViewBusiness(null);
      if (editingBusiness && editingBusiness._id === bToDelete._id) setEditingBusiness(null);
      setEditModalOpen(false);
    } catch (error) {
      setBusinessActionError(error.response?.data?.message || error.message || 'Unable to delete business.');
    } finally {
      setIsUpdatingBusiness(false);
    }
  };

  const filteredBusinesses = businesses.filter((b) => {
    const matchesCat = selectedCategory === 'ALL' || b.category === selectedCategory;
    const matchesQuery =
      !searchQuery ||
      b.businessName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.owner?.name.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesCat && matchesQuery;
  });

  return (
    <PageContainer>
      <Header onSearch={(q) => setSearchQuery(q)} />

      {/* Header section */}
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#542612]/10 text-[#542612] dark:text-[#542612] flex items-center justify-center border border-[#542612]/20">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl lg:text-3xl font-extrabold text-[#542612] dark:text-white tracking-tight">
              Discover Businesses in Your Community
            </h1>
            <p className="text-sm text-[#542612]/70 dark:text-[#542612]/60">
              Support home-run ventures, tutors, bakers, and fitness trainers right in your society
            </p>
          </div>
        </div>

        {!isAdmin && (
          <Button
            onClick={() => setOpenModal(true)}
            icon={Plus}
            className="bg-gradient-to-r from-[#542612] via-[#542612] to-[#542612] hover:from-[#542612] hover:to-[#542612] border-[#542612]/30"
          >
            Open Your Business
          </Button>
        )}
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-6 scrollbar-none">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(cat.id)}
            className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
              selectedCategory === cat.id
                ? 'bg-[#542612] text-white shadow-md shadow-[#542612]/20'
                : 'bg-[#F5EFE1] dark:bg-[#542612] text-[#542612] dark:text-[#F7F0DF] border border-[#542612]/20 dark:border-[#F7F0DF]/30 hover:bg-[#F7F0DF]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Business Cards Grid */}
      {filteredBusinesses.length === 0 ? (
        <EmptyState
          icon={Store}
          title="No businesses found"
          description="Be the first resident to list a business or home service in this category!"
          action={!isAdmin && (
            <Button onClick={() => setOpenModal(true)} size="sm">
              + Register Business
            </Button>
          )}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredBusinesses.map((b) => (
            <BusinessCard
              key={b._id}
              business={b}
              onClick={(bItem) => setViewBusiness(bItem)}
              onEdit={(bItem) => {
                setEditingBusiness(bItem);
                setEditModalOpen(true);
              }}
            />
          ))}
        </div>
      )}

      {/* Business Detail Drawer / Modal */}
      {viewBusiness && (
        <Modal
          isOpen={!!viewBusiness}
          onClose={() => setViewBusiness(null)}
          title={viewBusiness.businessName}
        >
          <div className="space-y-5">
            {/* Work Gallery */}
            {viewBusiness.images && viewBusiness.images.length > 0 && (
              <div>
                <h5 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#542612]/60">
                  Work Gallery
                </h5>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {viewBusiness.images.map((image, index) => (
                    <img
                      key={`${image}-${index}`}
                      src={getMediaUrl(image)}
                      alt={`${viewBusiness.businessName} work sample ${index + 1}`}
                      className="h-32 w-full rounded-xl object-cover"
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Avatar
                  src={viewBusiness.owner?.profileImage}
                  name={viewBusiness.owner?.name}
                  size="md"
                />
                <div>
                  <h4 className="font-bold text-sm text-[#542612] dark:text-white">
                    {viewBusiness.owner?.name || 'Resident Owner'}
                  </h4>
                  <span className="text-xs text-[#542612]/70">
                    {viewBusiness.owner?.house || 'Block B'} • {viewBusiness.timings || '09 AM - 08 PM'}
                    {viewBusiness.priceRange && ` • ${viewBusiness.priceRange}`}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 font-bold text-[#542612] bg-[#F7F0DF] dark:bg-[#542612]/40 px-3 py-1 rounded-xl text-xs">
                <Star className="w-3.5 h-3.5 fill-[#542612]" />
                <span>{viewBusiness.rating || 4.9}</span>
                <span className="font-medium text-[#542612]/60">
                  ({viewBusiness.reviewsCount || 0})
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-[#542612] dark:text-[#F7F0DF] leading-relaxed bg-[#F7F0DF] dark:bg-[#542612]/50 p-4 rounded-2xl">
              {viewBusiness.description}
            </p>

            {/* Services List */}
            {viewBusiness.services && viewBusiness.services.length > 0 && (
              <div>
                <h5 className="text-xs font-bold uppercase tracking-wider text-[#542612]/60 mb-2">
                  Available Services & Pricing
                </h5>
                <div className="space-y-2">
                  {viewBusiness.services.map((s, i) => {
                    const priceText = s.priceRange
                      ? s.priceRange
                      : s.minPrice && s.maxPrice && s.maxPrice > s.minPrice
                      ? `₹${s.minPrice} - ₹${s.maxPrice}`
                      : (s.price || s.minPrice ? `₹${s.price || s.minPrice}` : 'Quote on request');

                    return (
                      <div
                        key={i}
                        className="flex items-center justify-between p-3 rounded-xl bg-[#F5EFE1] dark:bg-[#542612] border border-[#542612]/15 dark:border-[#F7F0DF]/30/60 text-xs font-semibold"
                      >
                        <span className="text-[#542612] dark:text-[#F7F0DF]">
                          {s.name}
                        </span>
                        <span className="text-[#542612] dark:text-[#F7F0DF] font-extrabold">
                          {priceText}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Reviews */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#542612]" />
                <h5 className="text-xs font-bold uppercase tracking-wider text-[#542612]">
                  Reviews & Comments
                </h5>
              </div>

              {(viewBusiness.reviews || []).length === 0 ? (
                <p className="text-xs text-[#542612]/60">No comments yet. Be the first to review this business.</p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {viewBusiness.reviews.map((review) => (
                    <div key={review._id} className="rounded-xl bg-[#F5EFE1] p-3 border border-[#542612]/10">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#542612]">
                          {review.author?.name || 'Resident'}
                        </span>
                        <span className="flex items-center gap-0.5 text-xs font-bold text-[#542612]">
                          <Star className="w-3 h-3 fill-[#542612]" />
                          {review.rating}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#542612]/75">{review.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!isAdmin && <form onSubmit={handleAddReview} className="space-y-3 border-t border-[#542612]/10 pt-4">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#542612]">
                Leave a rating and comment
              </label>
              <div className="flex items-center gap-1" aria-label="Choose a rating">
                {[1, 2, 3, 4, 5].map((rating) => (
                  <button
                    key={rating}
                    type="button"
                    aria-label={`${rating} star${rating === 1 ? '' : 's'}`}
                    onClick={() => setReviewRating(rating)}
                    className="p-1"
                  >
                    <Star
                      className={`w-5 h-5 ${rating <= reviewRating ? 'fill-[#542612] text-[#542612]' : 'text-[#542612]/30'}`}
                    />
                  </button>
                ))}
              </div>
              <textarea
                value={reviewComment}
                onChange={(event) => setReviewComment(event.target.value)}
                placeholder="Share your experience..."
                rows={3}
                className="w-full rounded-xl border border-[#542612]/20 bg-[#F5EFE1] px-3 py-2 text-xs text-[#542612] placeholder:text-[#542612]/50 focus:outline-none focus:ring-2 focus:ring-[#542612]/30"
              />
              {reviewError && <p className="text-xs font-semibold text-red-700">{reviewError}</p>}
              <Button
                type="submit"
                icon={Send}
                loading={isSubmittingReview}
                size="sm"
                className="w-full"
              >
                Post Review
              </Button>
            </form>}

            {getBusinessPhone(viewBusiness) ? (
              <div className="pt-2">
                <div
                  className="flex w-full items-center gap-3 rounded-xl border border-[#EAA627]/50 bg-[#FFF4D6] px-4 py-3 text-[#542612] dark:border-[#EAA627]/60 dark:bg-[#542612] dark:text-[#F7F0DF]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAA627] text-[#542612]">
                    <Phone className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 text-left">
                    <span className="block text-[10px] font-bold uppercase tracking-wider opacity-70">
                      Contact Number
                    </span>
                    <span className="block select-text truncate text-sm font-extrabold">
                      {getBusinessPhone(viewBusiness)}
                    </span>
                  </span>
                </div>
              </div>
            ) : (
              <p className="pt-2 text-center text-xs font-semibold text-[#542612]/60">
                This business has not provided a phone number.
              </p>
            )}
            {canManageBusiness(viewBusiness) && (
              <div className="space-y-2 border-t border-[#542612]/10 pt-4">
                {businessActionError && (
                  <p className="text-xs font-semibold text-red-700">{businessActionError}</p>
                )}
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBusiness(viewBusiness);
                      setEditModalOpen(true);
                    }}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#542612] px-4 py-2.5 text-xs font-extrabold text-white transition-all hover:bg-[#3D1A0C] shadow-sm"
                  >
                    <Edit3 className="h-4 w-4" />
                    Edit Business & Prices
                  </button>
                  <button
                    type="button"
                    onClick={handleBusinessStatusChange}
                    disabled={isUpdatingBusiness}
                    className="flex items-center justify-center gap-2 rounded-xl border border-[#542612]/20 bg-[#F7F0DF] px-4 py-2.5 text-xs font-extrabold text-[#542612] transition-colors hover:bg-[#EDE2CB] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {viewBusiness.status === 'PAUSED' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                    {viewBusiness.status === 'PAUSED' ? 'Resume Business' : 'Pause Business'}
                  </button>
                  {isBusinessOwner(viewBusiness) && (
                    <button
                      type="button"
                      onClick={handleDeleteBusiness}
                      disabled={isUpdatingBusiness}
                      className="flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-extrabold text-red-700 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            )}
            </div>
        </Modal>
      )}

      {/* Edit Business Form */}
      {(editingBusiness || viewBusiness) && (
        <EditBusinessModal
          isOpen={editModalOpen}
          onClose={() => {
            setEditModalOpen(false);
            setEditingBusiness(null);
          }}
          business={editingBusiness || viewBusiness}
          onUpdated={handleBusinessUpdated}
          onDelete={handleDeleteBusiness}
        />
      )}

      {/* Open Business Form */}
      {!isAdmin && <OpenBusinessModal
        isOpen={openModal}
        onClose={() => setOpenModal(false)}
        onCreated={fetchBusinesses}
      />}
    </PageContainer>
  );
};

export default Businesses;
