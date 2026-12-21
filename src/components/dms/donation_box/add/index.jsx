import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosInstance from '../../../../utils/axios';
import FormInput from '../../../common/FormInput';
import FormSelect from '../../../common/FormSelect';
import SearchableMultiSelect from '../../../common/SearchableMultiSelect';
import Navbar from '../../../Navbar';
import PageHeader from '../../../common/PageHeader';
import LocationMapPicker from '../../../common/LocationMapPicker';
import {
  DEFAULT_COLLECTION_RADIUS_METERS,
  radiusFormToMeters,
  validateCollectionRadiusMeters,
} from '../../../../utils/geolocation';
import { useAuth } from '../../../../context/AuthContext';
import { dispatchListDataChanged } from '../../../../hooks/useListAutoRefresh';
import { COLLECTION_UNIT_TYPES, DEFAULT_COLLECTION_UNIT_TYPE } from '../../../../config/collectionUnits';

const AddDonationBox = () => {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const [form, setForm] = useState({
    // Unit identification
    type: DEFAULT_COLLECTION_UNIT_TYPE,
    name: '',
    key_no: '',
    
    // Location information
    country: 'Pakistan', // Default to Pakistan
    region: '',
    city: '',
    city_id: '', // City ID for payload
    route_id: '', // This will be the final selected route ID
    assigned_user_ids: [], // Array of user IDs for multiple assignments
    
    // Shop details
    shop_name: '',
    shopkeeper: '',
    cell_no: '',
    landmark_marketplace: '',
    route: '',
    
    // Box configuration
    box_type: 'medium',
    active_since: new Date().toISOString().split('T')[0],
    status: 'active',
    collection_frequency: 'weekly',
    location_radius_value: '100',
    location_radius_unit: 'm',
  });
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [deviceLocation, setDeviceLocation] = useState(null);
  
  // State for cascading dropdowns
  const [regions, setRegions] = useState([]);
  const [cities, setCities] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [assignedUsers, setAssignedUsers] = useState([]); // Array of user objects for display
  const [loadingRegions, setLoadingRegions] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);
  const [loadingRoutes, setLoadingRoutes] = useState(false);

  // Load regions for Pakistan on component mount
  useEffect(() => {
    fetchRegions('Pakistan');
  }, []);

  // Fetch regions for a country
  const fetchRegions = async (country) => {
    try {
      setLoadingRegions(true);
      const response = await axiosInstance.get(`/regions?country_id=1`);
      if (response.data.success) {
        setRegions(response.data.data || []);
      }
    } catch (err) {
      console.error('Error fetching regions:', err);
      setError('Failed to load regions');
    } finally {
      setLoadingRegions(false);
    }
  };

  // Fetch cities for a region
  const fetchCities = async (region) => {
    try {
      console.log("region", region);
      setLoadingCities(true);
      const response = await axiosInstance.get(`/cities?region_id=${region}`);
      if (response.data.success) {
        setCities(response.data.data || []);
      }
    } catch (err) {
      console.error('Error fetching cities:', err);
      setError('Failed to load cities');
    } finally {
      setLoadingCities(false);
    }
  };

  // Fetch routes for a city
  const fetchRoutes = async (city) => {
    try {
      setLoadingRoutes(true);
      const response = await axiosInstance.get(`/routes?city_id=${city}`);
      console.log('Routes API response:', response.data);
      if (response.data.success) {
        const routesData = response.data.data || [];
        console.log('Routes data:', routesData);
        setRoutes(routesData);
        
        // Optional route — do not auto-select when only one exists
      }
    } catch (err) {
      console.error('Error fetching routes:', err);
      setError('Failed to load routes');
    } finally {
      setLoadingRoutes(false);
    }
  };


  // Handle multiple user selection for assigned users
  const handleAssignedUsersSelect = (selectedUsers) => {
    setAssignedUsers(selectedUsers);
    const userIds = selectedUsers.map(user => user.id);
    setForm(prev => ({ ...prev, assigned_user_ids: userIds }));
  };

  // Handle clear all assigned users
  const handleAssignedUsersClear = () => {
    setAssignedUsers([]);
    setForm(prev => ({ ...prev, assigned_user_ids: [] }));
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const nextValue = type === 'checkbox' ? checked : value;
    console.log(`Form field changed: ${name} = ${nextValue}`);
    setForm(prev => {
      const updated = { ...prev, [name]: nextValue };
      if (name === 'name') updated.shop_name = nextValue;
      if (name === 'shop_name') updated.name = nextValue;
      return updated;
    });
    
    // Handle cascading dropdowns
    if (name === 'region') {
      setForm(prev => ({ ...prev, city: '', city_id: '', route_id: '' }));
      setCities([]);
      setRoutes([]);
      if (value) {
        fetchCities(value);
      }
    } else if (name === 'city') {
      // Keep city + city_id in sync (select value is city id)
      setForm((prev) => ({
        ...prev,
        city: value,
        city_id: value,
        route_id: '',
      }));
      setRoutes([]);
      if (value) {
        fetchRoutes(value);
      }
    } else if (name === 'route_id') {
      console.log('Route selected:', value);
    }
    
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      const location = deviceLocation;
      const hasCoords = !!(location?.latitude != null && location?.longitude != null);

      // Prepare donation box data
      const assignedIds = form.assigned_user_ids?.length
        ? form.assigned_user_ids
        : currentUser?.id
          ? [currentUser.id]
          : [];

      const unitName = form.name?.trim() || form.shop_name?.trim() || '';
      const isDonationBox = form.type === 'Donation Boxes';
      const cityIdNum = Number(form.city_id || form.city);
      const donationBoxData = {
        type: form.type || DEFAULT_COLLECTION_UNIT_TYPE,
        name: unitName,
        shop_name: unitName,
        key_no: isDonationBox ? (form.key_no || null) : (form.key_no || null),
        // City optional for Unit ID; when present backend auto-fills box_id_no
        city_id:
          Number.isFinite(cityIdNum) && cityIdNum > 0 ? cityIdNum : null,
        route_id: form.route_id ? Number(form.route_id) : null,
        assigned_user_ids: assignedIds,
        shopkeeper: form.shopkeeper || null,
        cell_no: form.cell_no || null,
        landmark_marketplace: form.landmark_marketplace || null,
        box_type: isDonationBox ? form.box_type : 'custom',
        active_since: form.active_since,
        status: form.status,
        frequency: form.collection_frequency || 'weekly',
        // GPS check only applies when coordinates are actually saved
        require_collection_location: hasCoords,
      };

      if (hasCoords) {
        const locationRadiusMeters = radiusFormToMeters(
          form.location_radius_value,
          form.location_radius_unit,
        );
        const radiusError = validateCollectionRadiusMeters(locationRadiusMeters);
        if (radiusError) {
          setError(radiusError);
          setIsSubmitting(false);
          return;
        }

        donationBoxData.registration_latitude = location.latitude;
        donationBoxData.registration_longitude = location.longitude;
        donationBoxData.registration_location_name = location.location_name || null;
        donationBoxData.registration_location_details = location.location_details || null;
        donationBoxData.location_radius_meters = locationRadiusMeters;
      }

      console.log('Submitting donation box data:', donationBoxData);
      console.log('Assigned users:', assignedUsers);
      console.log('Assigned user IDs:', form.assigned_user_ids);

      await axiosInstance.post('donation-box', donationBoxData);
      dispatchListDataChanged('donations');

      // Redirect to donation boxes list after successful creation
      navigate('/dms/donation_box/list'); 
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add donation box. Please try again.');
      console.error('Error adding donation box:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBack = () => {
    navigate('/dms/donation_box/list');
  };

  // Country options (default to Pakistan)
  const countryOptions = [
    { value: 'Pakistan', label: 'Pakistan' }
  ];

  const boxTypeOptions = [
    { value: 'small', label: 'Small (S)' },
    { value: 'medium', label: 'Medium (M)' },
    { value: 'large', label: 'Large (L)' },
    { value: 'custom', label: 'Custom (C)' },
  ];

  const statusOptions = [
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'InActive' },
    { value: 'removed', label: 'Removed' },
    { value: 'broken', label: 'Broken' },
    { value: 'snr', label: 'SNR' },
    { value: 'misplaced_stolen', label: 'Misplaced/Stolen' },
  ];

  const collectionFrequencyOptions = [
    { value: 'weekly', label: 'Weekly' },
    { value: 'biweekly', label: 'Bi-Weekly' },
    { value: 'monthly', label: 'Monthly' },
    { value: 'yearly', label: 'Yearly' }
  ];


  return (
    <>
      <Navbar />
      <div className="form-content">
        <PageHeader 
          title="Add Collection Unit" 
          onBack={handleBack}
        />
        
        {error && (
          <div className="status-message status-message--error">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form">
          {/* Unit Identification */}
          <div className="form-section">
            <h3 className="form-section-heading">Collection Unit Identification</h3>
            <div className="form-grid-2">
              <FormSelect
                label="Collection Unit Type"
                name="type"
                value={form.type}
                onChange={handleChange}
                options={COLLECTION_UNIT_TYPES.map(t => ({ value: t, label: t }))}
                required
              />

              <FormInput
                label={form.type === 'Mosques' ? 'Mosque Name' : 'Name'}
                type="text"
                name="name"
                value={form.name || form.shop_name}
                onChange={handleChange}
                placeholder={form.type === 'Mosques' ? 'e.g., Jamia Masjid Bilal' : 'e.g., Al-Madina Store, City Mall, etc.'}
                required
              />

              {form.type === 'Donation Boxes' && (
                <FormInput
                  label="Key Number"
                  type="text"
                  name="key_no"
                  value={form.key_no}
                  onChange={handleChange}
                  placeholder="e.g., 625, 71, 681"
                />
              )}
            </div>
          </div>
          {/* Unit Configuration */}
          <div className="form-section">
            <div className="form-grid-2">
              {form.type === 'Donation Boxes' && (
                <FormSelect
                  label="Box Size"
                  name="box_type"
                  value={form.box_type}
                  onChange={handleChange}
                  options={boxTypeOptions}
                  required
                />
              )}

              <FormSelect
                label="Collection Frequency"
                name="collection_frequency"
                value={form.collection_frequency}
                onChange={handleChange}
                options={collectionFrequencyOptions}
                required
              />
            </div>
          </div>

          {/* Location Information */}
          <div className="form-section">
            <h3 className="form-section-heading">Location Information</h3>
            <div className="form-grid-2">
              <FormSelect
                label="Country"
                name="country"
                value={form.country}
                onChange={handleChange}
                options={countryOptions}
                required
                disabled={true} // Fixed to Pakistan
              />

              <FormSelect
                label="Region"
                name="region"
                value={form.region}
                onChange={handleChange}
                options={regions.map(region => ({ value: region.id, label: region.name }))}
                required
                disabled={loadingRegions}
                placeholder={loadingRegions ? "Loading regions..." : "Select region"}
              />

              <FormSelect
                label="City"
                name="city"
                value={form.city}
                onChange={handleChange}
                options={cities.map(city => ({ value: city.id, label: city.name }))}
                required
                disabled={loadingCities || !form.region}
                placeholder={loadingCities ? "Loading cities..." : !form.region ? "Select region first" : "Select city"}
              />

              <FormSelect
                label="Route (optional)"
                name="route_id"
                value={form.route_id}
                onChange={handleChange}
                options={routes.map(route => ({ value: route.id, label: route.name }))}
                disabled={loadingRoutes || !form.city}
                showDefaultOption={true}
                defaultOptionText={loadingRoutes ? "Loading routes..." : !form.city ? "Select city first" : "No route"}
              />

              <FormInput
                label="Landmark / Marketplace"
                type="text"
                name="landmark_marketplace"
                value={form.landmark_marketplace}
                onChange={handleChange}
                placeholder="e.g., Millat Road, Green Town, Satyana Road"
              />

              <SearchableMultiSelect
                label="Assign Collectors"
                // placeholder="Search and select multiple users..."
                apiEndpoint="/users/options?department=fund_raising"
                onSelect={handleAssignedUsersSelect}
                onClear={handleAssignedUsersClear}
                value={assignedUsers}
                displayKey="first_name"
                valueKey="id"
                allowResearch={true}
                debounceDelay={500}
                minSearchLength={2}
                renderOption={(user, index) => (
                  <div style={{ padding: '8px' }}>
                    <div style={{ fontWeight: '500', marginBottom: '4px' }}>
                      {user.first_name} {user.last_name}
                    </div>
                    <div style={{ fontSize: '12px', color: '#666' }}>
                      {user.email}
                    </div>
                    {user.department && (
                      <div style={{ fontSize: '11px', color: '#999', marginTop: '2px' }}>
                        {user.department} • {user.role || 'User'}
                      </div>
                    )}
                  </div>
                )}
              />
              
              {/* Show selected users count */}
              {assignedUsers.length > 0 && (
                <div style={{ 
                  marginTop: '8px', 
                  fontSize: '14px', 
                  color: '#28a745',
                  fontWeight: '500'
                }}>
                  ✓ {assignedUsers.length} user{assignedUsers.length !== 1 ? 's' : ''} selected
                </div>
              )}
            </div>
          </div>

          {/* Contact Details */}
          <div className="form-section">
            <h3 className="form-section-heading">{form.type === "Mosques" ? "Mosque Contact Details" : "Contact Details"}</h3>
            <div className="form-grid-2">
              <FormInput
                label={form.type === "Mosques" ? "Contact Person / Imam Name" : "Shopkeeper / Contact Person"}
                type="text"
                name="shopkeeper"
                value={form.shopkeeper}
                onChange={handleChange}
                placeholder={form.type === "Mosques" ? "e.g., Imam Abdul Rehman, Qari Saeed" : "e.g., Muneeb, Muzamil"}
              />

              <FormInput
                label="Cell Number"
                type="tel"
                name="cell_no"
                value={form.cell_no}
                onChange={handleChange}
                placeholder="e.g., 0317-2841827"
              />

            </div>
          </div>

          <details className="form-section form-section--collapse">
            <summary className="form-section-heading form-section-heading--collapse">
              Box GPS coordinates (optional)
            </summary>
            <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#64748b' }}>
              Optional. If you save a pin, collections must be within the margin (default {DEFAULT_COLLECTION_RADIUS_METERS}m). Skip to allow collection from anywhere.
            </p>
            <div className="form-grid-2" style={{ marginBottom: '16px' }}>
              <FormInput
                label="Collection margin"
                type="number"
                name="location_radius_value"
                value={form.location_radius_value}
                onChange={handleChange}
                min={form.location_radius_unit === 'km' ? '0.01' : '10'}
                max={form.location_radius_unit === 'km' ? '10' : '10000'}
                step={form.location_radius_unit === 'km' ? '0.1' : '1'}
                placeholder={form.location_radius_unit === 'km' ? 'e.g. 0.1' : 'e.g. 100'}
              />
              <FormSelect
                label="Margin unit"
                name="location_radius_unit"
                value={form.location_radius_unit}
                onChange={handleChange}
                options={[
                  { value: 'm', label: 'Meters (m)' },
                  { value: 'km', label: 'Kilometers (km)' },
                ]}
              />
            </div>
            <LocationMapPicker
              value={deviceLocation}
              onChange={setDeviceLocation}
              axiosInstance={axiosInstance}
              disabled={isSubmitting}
            />
          </details>

          <div className="form-actions">
            <button 
              type="submit" 
              className="primary_btn" 
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Adding Collection Unit...' : 'Add Collection Unit'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
};

export default AddDonationBox;
