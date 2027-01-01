import API from './axios';

const data = (request) => request.then((response) => response.data);

export const authService = {
  login: (credentials) => data(API.post('/auth/login', {
    ...credentials,
    email: credentials.email?.trim().toLowerCase(),
  })),
  register: (userData) => data(API.post('/auth/register', {
    ...userData,
    email: userData.email?.trim().toLowerCase(),
  })),
  getMe: () => data(API.get('/auth/me')),
};

export const postService = {
  getAll: async () => (await data(API.get('/posts'))).posts || [],
  create: (postData) => data(API.post('/posts', postData)),
  delete: (postId) => data(API.delete(`/posts/${postId}`)),
  deleteMine: () => data(API.delete('/posts/mine')),
  togglePin: (postId) => data(API.patch(`/posts/${postId}/pin`)),
  acknowledge: (postId) => data(API.post(`/posts/${postId}/acknowledge`)),
  getAcknowledgements: (postId) => data(API.get(`/posts/${postId}/acknowledgements`)),
  remindNonAcknowledgers: (postId) => data(API.post(`/posts/${postId}/remind-non-acknowledgers`)),
  toggleLike: (postId) => data(API.post(`/posts/${postId}/like`)),
  addComment: (postId, text) => data(API.post(`/posts/${postId}/comment`, { text })),
  deleteComment: (postId, commentId) => data(API.delete(`/posts/${postId}/comment/${commentId}`)),
};

export const eventService = {
  getAll: async () => (await data(API.get('/events'))).events || [],
  getMemories: async () => (await data(API.get('/events/memories'))).events || [],
  create: (eventData) => {
    const isFormData = eventData instanceof FormData;
    return data(API.post('/events', eventData, isFormData ? {
      headers: { 'Content-Type': 'multipart/form-data' },
    } : {}));
  },
  toggleRSVP: (eventId) => data(API.post(`/events/${eventId}/rsvp`)),
  uploadMemories: (eventId, formData) => data(API.post(`/events/${eventId}/memories`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })),
  deleteMemory: (eventId, memoryId) => data(API.delete(`/events/${eventId}/memories/${memoryId}`)),
  getAttendance: (eventId) => data(API.get(`/events/${eventId}/attendance`)),
  updateAttendance: (eventId, residentId, status) => (
    data(API.put(`/events/${eventId}/attendance/${residentId}`, { status }))
  ),
};

export const businessService = {
  getAll: async () => (await data(API.get('/businesses'))).businesses || [],
  create: (businessData) => data(API.post('/businesses', businessData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })),
  update: (businessId, businessData) => data(API.put(`/businesses/${businessId}`, businessData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })),
  updateStatus: (businessId, status, action) => {
    let endpoint = action;
    if (!endpoint) {
      endpoint = {
        ACTIVE: 'resume',
        RESUME: 'resume',
        APPROVE: 'approve',
        PAUSED: 'pause',
        CLOSED: 'close',
      }[status];
    }
    if (!endpoint) {
      return Promise.reject(new Error(`Unsupported business status: ${status}`));
    }
    return data(API.put(`/businesses/${businessId}/${endpoint}`));
  },
  delete: (businessId) => data(API.delete(`/businesses/${businessId}`)),
  addReview: (businessId, reviewData) => data(API.post(`/businesses/${businessId}/reviews`, reviewData)),
};

export const complaintService = {
  getAll: async () => (await data(API.get('/complaints'))).complaints || [],
  create: (complaintData) => data(API.post('/complaints', complaintData)),
  updateStatus: (complaintId, payload) => {
    const body = typeof payload === 'string' ? { status: payload } : payload;
    return data(API.put(`/complaints/${complaintId}/status`, body));
  },
};

export const notificationService = {
  getAll: async () => (await data(API.get('/notifications'))).notifications || [],
  markAllAsRead: () => data(API.put('/notifications/read-all')),
  markAsRead: (id) => data(API.put(`/notifications/${id}/read`)),
};

export const metaService = {
  getCommunities: async () => (await data(API.get('/communities'))).communities || [],
  getCommunityDetails: async (communityId) => await data(API.get(`/communities/${communityId}/details`)),
  addCommunity: (communityData) => data(API.post('/communities', communityData)),
  deleteCommunity: (communityId) => data(API.delete(`/communities/${communityId}`)),
  assignCommunityHead: (communityId, headData) => data(API.post(`/communities/${communityId}/assign-head`, headData)),
  assignBlockManager: (communityId, payload) => data(API.post(`/communities/${communityId}/assign-block-manager`, payload)),
  createBlockManager: (communityId, managerData) => data(API.post(`/communities/${communityId}/create-block-manager`, managerData)),
  getBlocks: async () => (await data(API.get('/blocks'))).blocks || [],
  getBlockById: (id) => data(API.get(`/blocks/${id}`)),
  assignBlockManagerDirect: (blockId, residentId) => data(API.put(`/blocks/${blockId}/manager`, { residentId })),
  removeBlockManagerDirect: (blockId) => data(API.delete(`/blocks/${blockId}/manager`)),
  getHouses: async (query = '') => (await data(API.get(`/houses${query}`))).houses || [],
  getUsers: async (query = '') => (await data(API.get(`/users${query}`))).users || [],
  approveUser: (userId) => data(API.put(`/users/${userId}/approve`)),
  rejectUser: (userId, reason) => data(API.put(`/users/${userId}/reject`, { reason })),
  addUser: (userData) => data(API.post('/auth/register', userData)),
  deleteUser: (userId) => data(API.delete(`/users/${userId}`)),
  updateUser: (userId, userData) => data(API.put(`/users/${userId}`, userData)),
};

export const blockService = {
  getAll: async () => (await data(API.get('/blocks'))).blocks || [],
  getById: (id) => data(API.get(`/blocks/${id}`)),
  assignManager: (blockId, residentId) => data(API.put(`/blocks/${blockId}/manager`, { residentId })),
  removeManager: (blockId) => data(API.delete(`/blocks/${blockId}/manager`)),
};

export const recordService = {
  getAll: async (category) => (await data(API.get('/records' + (category ? `?category=${category}` : '')))).records || [],
  create: (recordData) => data(API.post('/records', recordData)),
  delete: (recordId) => data(API.delete(`/records/${recordId}`)),
};

export const hallService = {
  getCommunities: async () => (await data(API.get('/halls/communities'))).communities || [],
  getManagement: () => data(API.get('/halls/management')),
  getAll: async (community) => (
    await data(API.get('/halls', { params: community ? { community } : {} }))
  ).halls || [],
  getAvailability: async (hallId, month) => (
    await data(API.get(`/halls/${hallId}/availability`, { params: { month } }))
  ).availability || [],
  create: (hallData) => data(API.post('/halls', hallData)),
  update: (hallId, hallData) => data(API.put(`/halls/${hallId}`, hallData)),
  book: (hallId, bookingData) => data(API.post(`/halls/${hallId}/bookings`, bookingData)),
  getMine: async () => (await data(API.get('/halls/my-bookings'))).bookings || [],
  cancel: (bookingId) => data(API.post(`/halls/bookings/${bookingId}/cancel`)),
  getRecords: (filters = {}) => data(API.get('/halls/booking-records', { params: filters })),
  updateCommunity: (communityData) => data(API.put('/communities/me', communityData)),
};
