'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { getUserProfile, updateUserCapabilities } from '@/firebase/firestore'
import Link from 'next/link'
import Image from 'next/image'

// Types for our capability system
interface CapabilityRecord {
  id: string;
  value: string;
  date: string;
  vitals?: {
    rhr?: string;
    hrv?: string;
    sleep?: string;
  };
  imageUrl?: string;
  notes?: string;
  isPR: boolean;
}

interface CapabilityDefinition {
  id: string;
  name: string;
  unit: string;
  placeholder: string;
  isCustom?: boolean;
  createdBy?: string;
  higherIsBetter: boolean;
}

interface CapabilityCategory {
  name: string;
  icon: string;
  metrics: CapabilityDefinition[];
}

// Additional interface for current vitals tracking
interface CurrentVitals {
  rhr?: string;
  hrv?: string;
  sleep?: string;
  lastUpdated?: string;
  vo2Max?: string;
  trends?: {
    rhr?: 'up' | 'down' | 'stable';
    hrv?: 'up' | 'down' | 'stable';
    sleep?: 'up' | 'down' | 'stable';
  };
}

// Default capability categories and metrics
const defaultCapabilityCategories: CapabilityCategory[] = [
  {
    name: 'Strength',
    icon: '🏋️',
    metrics: [
      { id: 'deadlift', name: 'Deadlift', unit: 'kg or BW multiplier', placeholder: 'e.g., 100kg or 1.5x BW', higherIsBetter: true },
      { id: 'benchPress', name: 'Bench Press', unit: 'kg or BW multiplier', placeholder: 'e.g., 80kg or 1.0x BW', higherIsBetter: true },
      { id: 'squat', name: 'Squat', unit: 'kg or BW multiplier', placeholder: 'e.g., 120kg or 1.5x BW', higherIsBetter: true }
    ]
  },
  {
    name: 'Endurance',
    icon: '🏃',
    metrics: [
      { id: 'run5k', name: '5K Run', unit: 'time (MM:SS)', placeholder: 'e.g., 25:30', higherIsBetter: false },
      { id: 'run10k', name: '10K Run', unit: 'time (MM:SS)', placeholder: 'e.g., 55:45', higherIsBetter: false },
      { id: 'vo2Max', name: 'VO2 Max', unit: 'ml/kg/min', placeholder: 'e.g., 45', higherIsBetter: true }
    ]
  },
  {
    name: 'Performance',
    icon: '⚡',
    metrics: [
      { id: 'verticalJump', name: 'Vertical Jump', unit: 'inches or cm', placeholder: 'e.g., 24in or 60cm', higherIsBetter: true },
      { id: 'sprintSpeed', name: 'Sprint Speed (100m)', unit: 'seconds', placeholder: 'e.g., 13.5', higherIsBetter: false },
      { id: 'pushups', name: 'Push-ups (max)', unit: 'count', placeholder: 'e.g., 30', higherIsBetter: true }
    ]
  },
  {
    name: 'Recovery',
    icon: '💤',
    metrics: [
      { id: 'restingHeartRate', name: 'Resting Heart Rate', unit: 'BPM', placeholder: 'e.g., 58', higherIsBetter: false },
      { id: 'hrv', name: 'Heart Rate Variability', unit: 'ms', placeholder: 'e.g., 65', higherIsBetter: true },
      { id: 'sleepQuality', name: 'Sleep Quality', unit: 'score (0-100)', placeholder: 'e.g., 85', higherIsBetter: true }
    ]
  },
  {
    name: 'Custom',
    icon: '🔍',
    metrics: []
  }
];

export default function CapabilitiesPage() {
  const router = useRouter()
  const { user, loading } = useAuth()
  const [capabilityCategories, setCapabilityCategories] = useState<CapabilityCategory[]>(defaultCapabilityCategories)
  const [capabilities, setCapabilities] = useState<Record<string, CapabilityRecord[]>>({})
  const [wearableConnected, setWearableConnected] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [loadingData, setLoadingData] = useState(true)
  const [currentVitals, setCurrentVitals] = useState<CurrentVitals>({})
  
  // States for adding new achievements
  const [showAddModal, setShowAddModal] = useState(false)
  const [selectedCapability, setSelectedCapability] = useState<CapabilityDefinition | null>(null)
  const [newAchievement, setNewAchievement] = useState<Partial<CapabilityRecord>>({
    date: new Date().toISOString().split('T')[0],
    vitals: {}
  })
  const [achievementImage, setAchievementImage] = useState<File | null>(null)
  
  // States for custom capability creation
  const [showCustomModal, setShowCustomModal] = useState(false)
  const [customCategory, setCustomCategory] = useState('')
  const [newCustomCapability, setNewCustomCapability] = useState<Partial<CapabilityDefinition>>({
    higherIsBetter: true
  })
  
  // Redirect if not authenticated
  useEffect(() => {
    if (!loading && !user) {
      router.push('/login?redirectTo=/capabilities')
      return
    }
    
    // Load user profile and capabilities
    const loadUserData = async () => {
      if (!user) return
      
      try {
        setLoadingData(true)
        const userProfile = await getUserProfile(user.uid) as any
        
        if (userProfile && userProfile.capabilities) {
          try {
            // Parse stored capabilities from JSON if needed
            const parsedCapabilities = typeof userProfile.capabilities === 'string' 
              ? JSON.parse(userProfile.capabilities) 
              : userProfile.capabilities
              
            setCapabilities(parsedCapabilities)
          } catch (e) {
            console.error('Error parsing capabilities:', e)
            setCapabilities({})
          }
        }
        
        // Load custom capabilities
        if (userProfile && userProfile.customCapabilities) {
          try {
            const customCapabilities = typeof userProfile.customCapabilities === 'string'
              ? JSON.parse(userProfile.customCapabilities)
              : userProfile.customCapabilities
              
            // Merge custom capabilities with default categories
            const updatedCategories = [...defaultCapabilityCategories]
            
            // Add custom capabilities to appropriate categories
            customCapabilities.forEach((capability: CapabilityDefinition) => {
              const categoryIndex = updatedCategories.findIndex(cat => cat.name === 'Custom')
              if (categoryIndex >= 0) {
                updatedCategories[categoryIndex].metrics.push(capability)
              }
            })
            
            setCapabilityCategories(updatedCategories)
          } catch (e) {
            console.error('Error parsing custom capabilities:', e)
          }
        }
        
        // Load current vitals
        if (userProfile && userProfile.currentVitals) {
          try {
            const vitals = typeof userProfile.currentVitals === 'string'
              ? JSON.parse(userProfile.currentVitals)
              : userProfile.currentVitals
            
            setCurrentVitals(vitals)
          } catch (e) {
            console.error('Error parsing vitals:', e)
          }
        } else {
          // If no vitals exist yet, initialize with mock data for demo
          setCurrentVitals({
            rhr: '62',
            hrv: '68',
            sleep: '85',
            vo2Max: '46',
            lastUpdated: new Date().toISOString(),
            trends: {
              rhr: 'down',
              hrv: 'up',
              sleep: 'stable'
            }
          })
        }
      } catch (error) {
        console.error('Error loading user capabilities:', error)
      } finally {
        setLoadingData(false)
      }
    }
    
    if (user) {
      loadUserData()
    }
  }, [user, loading, router])
  
  const connectToWearable = async (provider: string) => {
    // In a real implementation, this would trigger OAuth flow with the provider
    // For now, we'll simulate a successful connection
    setWearableConnected(true)
    
    // Simulate getting data from wearable
    const mockWearableData = {
      restingHeartRate: '62',
      hrv: '75',
      sleepQuality: '82',
      vo2Max: '48',
    }
    
    // Update current vitals with the new data
    const updatedVitals = {
      rhr: mockWearableData.restingHeartRate,
      hrv: mockWearableData.hrv,
      sleep: mockWearableData.sleepQuality,
      vo2Max: mockWearableData.vo2Max,
      lastUpdated: new Date().toISOString(),
      trends: {
        rhr: 'down',
        hrv: 'up',
        sleep: 'stable'
      }
    }
    
    setCurrentVitals(updatedVitals)
    
    // Save to user profile
    if (user) {
      try {
        await updateUserCapabilities(user.uid, {
          currentVitals: JSON.stringify(updatedVitals)
        } as Record<string, string>)
      } catch (e) {
        console.error('Error saving vitals:', e)
      }
    }
    
    // Also update the new achievement with wearable data
    setNewAchievement(prev => ({
      ...prev,
      vitals: {
        ...prev.vitals,
        rhr: mockWearableData.restingHeartRate,
        hrv: mockWearableData.hrv,
        sleep: mockWearableData.sleepQuality
      }
    }))
    
    setSuccessMessage(`Connected to ${provider} successfully!`)
    setTimeout(() => setSuccessMessage(''), 3000)
  }
  
  const handleAddAchievement = (capability: CapabilityDefinition) => {
    setSelectedCapability(capability)
    setNewAchievement({
      id: capability.id,
      date: new Date().toISOString().split('T')[0],
      vitals: {}
    })
    setAchievementImage(null)
    setShowAddModal(true)
  }
  
  const handleNewAchievementChange = (field: string, value: string) => {
    setNewAchievement(prev => ({
      ...prev,
      [field]: value
    }))
  }
  
  const handleVitalsChange = (field: string, value: string) => {
    setNewAchievement(prev => ({
      ...prev,
      vitals: {
        ...prev.vitals,
        [field]: value
      }
    }))
  }
  
  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      setAchievementImage(file)
    }
  }
  
  const saveAchievement = async () => {
    if (!selectedCapability || !user) return
    
    try {
      setIsSubmitting(true)
      
      // Create a complete achievement record
      const capabilityId = selectedCapability.id
      const newRecord: CapabilityRecord = {
        id: capabilityId,
        value: newAchievement.value || '',
        date: newAchievement.date || new Date().toISOString().split('T')[0],
        vitals: newAchievement.vitals,
        notes: newAchievement.notes,
        isPR: false,
        // In a real app, we would upload the image and store the URL
        // For now we'll use a placeholder or object URL if available
        imageUrl: achievementImage ? URL.createObjectURL(achievementImage) : undefined
      }
      
      // Get existing records for this capability
      const existingRecords = capabilities[capabilityId] || []
      
      // Determine if this is a PR
      if (existingRecords.length > 0) {
        const isPR = determineIfPR(newRecord, existingRecords, selectedCapability.higherIsBetter)
        newRecord.isPR = isPR
      } else {
        // First record is automatically a PR
        newRecord.isPR = true
      }
      
      // Update the capabilities state
      const updatedCapabilities = {
        ...capabilities,
        [capabilityId]: [...existingRecords, newRecord].sort((a, b) => 
          new Date(b.date).getTime() - new Date(a.date).getTime()
        )
      }
      
      setCapabilities(updatedCapabilities)
      
      // Save to the database
      await updateUserCapabilities(user.uid, {
        capabilities: JSON.stringify(updatedCapabilities)
      } as Record<string, string>)
      
      // If this is a PR, update the Hero score (in a real implementation)
      if (newRecord.isPR) {
        // In a real app, this would trigger a recalculation of the Hero score
        console.log('New PR achieved - Hero score would be updated')
        
        // Example of updating hero data with verified capability
        try {
          await updateUserCapabilities(user.uid, {
            verifiedCapabilities: JSON.stringify({
              ...JSON.parse(user.verifiedCapabilities || '{}'),
              [capabilityId]: {
                value: newRecord.value,
                date: newRecord.date,
                verified: true
              }
            })
          } as Record<string, string>)
        } catch (e) {
          // This is just a placeholder - in a real app we'd handle this better
          console.error('Error updating hero data:', e)
        }
      }
      
      setSuccessMessage('Achievement recorded successfully!')
      setTimeout(() => setSuccessMessage(''), 3000)
      setShowAddModal(false)
    } catch (error) {
      console.error('Error saving achievement:', error)
      setErrorMessage('Failed to save achievement')
    } finally {
      setIsSubmitting(false)
    }
  }
  
  const determineIfPR = (
    newRecord: CapabilityRecord, 
    existingRecords: CapabilityRecord[], 
    higherIsBetter: boolean
  ): boolean => {
    // Determine if the new record is a personal best
    const newValue = parseFloat(newRecord.value)
    if (isNaN(newValue)) return false
    
    // Find the current best value
    const bestRecord = existingRecords
      .filter(record => !isNaN(parseFloat(record.value)))
      .reduce((best, current) => {
        const currentValue = parseFloat(current.value)
        if (!best) return current
        
        const bestValue = parseFloat(best.value)
        if (higherIsBetter) {
          return currentValue > bestValue ? current : best
        } else {
          return currentValue < bestValue ? current : best
        }
      }, null as CapabilityRecord | null)
      
    if (!bestRecord) return true
    
    const bestValue = parseFloat(bestRecord.value)
    return higherIsBetter ? newValue > bestValue : newValue < bestValue
  }
  
  const handleAddCustomCapability = () => {
    setShowCustomModal(true)
    setCustomCategory('Custom')
    setNewCustomCapability({
      id: '',
      name: '',
      unit: '',
      placeholder: '',
      higherIsBetter: true,
      isCustom: true
    })
  }
  
  const handleCustomCapabilityChange = (field: string, value: any) => {
    setNewCustomCapability(prev => ({
      ...prev,
      [field]: value
    }))
  }
  
  const saveCustomCapability = async () => {
    if (!user || !newCustomCapability.name || !newCustomCapability.unit) {
      setErrorMessage('Name and unit are required')
      return
    }
    
    try {
      setIsSubmitting(true)
      
      // Create a unique ID for the custom capability
      const customId = `custom_${newCustomCapability.name.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}`
      
      const customCapability: CapabilityDefinition = {
        id: customId,
        name: newCustomCapability.name,
        unit: newCustomCapability.unit,
        placeholder: newCustomCapability.placeholder || `e.g., ${newCustomCapability.unit}`,
        higherIsBetter: newCustomCapability.higherIsBetter || true,
        isCustom: true,
        createdBy: user.uid
      }
      
      // Add to the appropriate category
      const updatedCategories = [...capabilityCategories]
      const categoryIndex = updatedCategories.findIndex(cat => cat.name === customCategory)
      
      if (categoryIndex >= 0) {
        updatedCategories[categoryIndex].metrics.push(customCapability)
        setCapabilityCategories(updatedCategories)
      }
      
      // Save custom capabilities to user profile
      // In a real app, we would save the custom capabilities to the user's profile
      
      setSuccessMessage('Custom capability added successfully!')
      setTimeout(() => setSuccessMessage(''), 3000)
      setShowCustomModal(false)
    } catch (error) {
      console.error('Error adding custom capability:', error)
      setErrorMessage('Failed to add custom capability')
    } finally {
      setIsSubmitting(false)
    }
  }
  
  // Loading state
  if (loading || loadingData) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center pt-16">
        <div className="animate-spin w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full"></div>
      </div>
    )
  }
  
  return (
    <main className="min-h-screen bg-black text-white pt-24 pb-16">
      <div className="max-w-4xl mx-auto px-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold">Your Capabilities</h1>
            <p className="text-gray-400 mt-2">
              Track your achievements and progression over time
            </p>
          </div>
          
          <Link 
            href="/hero"
            className="mt-4 md:mt-0 text-sm text-yellow-400 px-4 py-2 border border-yellow-500/30 rounded-md hover:bg-yellow-500/10 transition-colors"
          >
            Back to Hero Form
          </Link>
        </div>
        
        {/* Current Vitals Dashboard */}
        <div className="bg-gray-900/40 backdrop-blur-md p-6 rounded-xl border border-gray-800 mb-8">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4">
            <h2 className="text-xl font-semibold">Current Vitals</h2>
            
            <div className="flex items-center mt-2 md:mt-0">
              <span className="text-xs text-gray-400 mr-2">
                {currentVitals.lastUpdated 
                  ? `Last updated: ${new Date(currentVitals.lastUpdated).toLocaleDateString()}`
                  : 'Not synced yet'
                }
              </span>
              <button 
                onClick={() => connectToWearable('Wearable')}
                className={`text-xs px-2 py-1 rounded ${
                  wearableConnected 
                    ? 'bg-green-900/30 text-green-400 border border-green-500/30' 
                    : 'bg-gray-800 text-white'
                }`}
              >
                {wearableConnected ? 'Sync Now' : 'Connect Device'}
              </button>
            </div>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {/* Resting Heart Rate */}
            <div className="bg-gray-800/50 p-4 rounded-lg">
              <div className="flex justify-between items-center mb-1">
                <div className="text-gray-400 text-sm">Resting Heart Rate</div>
                {currentVitals.trends?.rhr && (
                  <div className={`text-xs ${
                    currentVitals.trends.rhr === 'down' 
                      ? 'text-green-400' 
                      : currentVitals.trends.rhr === 'up' 
                        ? 'text-red-400' 
                        : 'text-gray-400'
                  }`}>
                    {currentVitals.trends.rhr === 'down' && '▼'}
                    {currentVitals.trends.rhr === 'up' && '▲'}
                    {currentVitals.trends.rhr === 'stable' && '■'}
                  </div>
                )}
              </div>
              <div className="flex items-baseline">
                <div className="text-2xl font-bold">{currentVitals.rhr || '--'}</div>
                <div className="text-sm text-gray-500 ml-1">BPM</div>
              </div>
            </div>
            
            {/* HRV */}
            <div className="bg-gray-800/50 p-4 rounded-lg">
              <div className="flex justify-between items-center mb-1">
                <div className="text-gray-400 text-sm">HRV</div>
                {currentVitals.trends?.hrv && (
                  <div className={`text-xs ${
                    currentVitals.trends.hrv === 'up' 
                      ? 'text-green-400' 
                      : currentVitals.trends.hrv === 'down' 
                        ? 'text-red-400' 
                        : 'text-gray-400'
                  }`}>
                    {currentVitals.trends.hrv === 'up' && '▲'}
                    {currentVitals.trends.hrv === 'down' && '▼'}
                    {currentVitals.trends.hrv === 'stable' && '■'}
                  </div>
                )}
              </div>
              <div className="flex items-baseline">
                <div className="text-2xl font-bold">{currentVitals.hrv || '--'}</div>
                <div className="text-sm text-gray-500 ml-1">ms</div>
              </div>
            </div>
            
            {/* Sleep */}
            <div className="bg-gray-800/50 p-4 rounded-lg">
              <div className="flex justify-between items-center mb-1">
                <div className="text-gray-400 text-sm">Sleep Quality</div>
                {currentVitals.trends?.sleep && (
                  <div className={`text-xs ${
                    currentVitals.trends.sleep === 'up' 
                      ? 'text-green-400' 
                      : currentVitals.trends.sleep === 'down' 
                        ? 'text-red-400' 
                        : 'text-gray-400'
                  }`}>
                    {currentVitals.trends.sleep === 'up' && '▲'}
                    {currentVitals.trends.sleep === 'down' && '▼'}
                    {currentVitals.trends.sleep === 'stable' && '■'}
                  </div>
                )}
              </div>
              <div className="flex items-baseline">
                <div className="text-2xl font-bold">{currentVitals.sleep || '--'}</div>
                <div className="text-sm text-gray-500 ml-1">/100</div>
              </div>
            </div>
            
            {/* VO2 Max */}
            <div className="bg-gray-800/50 p-4 rounded-lg">
              <div className="flex justify-between items-center mb-1">
                <div className="text-gray-400 text-sm">VO2 Max</div>
              </div>
              <div className="flex items-baseline">
                <div className="text-2xl font-bold">{currentVitals.vo2Max || '--'}</div>
                <div className="text-sm text-gray-500 ml-1">ml/kg/min</div>
              </div>
            </div>
          </div>
          
          <div className="mt-4 flex justify-between items-center">
            <div className="text-sm text-gray-400">
              Your vitals data is used to calculate your Performance Score
            </div>
            
            <Link
              href="/hero"
              className="text-sm text-yellow-400 hover:text-yellow-300 transition-colors"
            >
              View Hero Form →
            </Link>
          </div>
        </div>
        
        {/* Action Bar */}
        <div className="flex flex-wrap gap-3 mb-8">
          <button
            onClick={handleAddCustomCapability}
            className="px-4 py-2 bg-gray-800 text-white rounded-md hover:bg-gray-700 transition-colors flex items-center"
          >
            <span className="mr-2">+ Add Custom Capability</span>
          </button>
          
          <button 
            onClick={() => setWearableConnected(!wearableConnected)}
            className={`px-4 py-2 rounded-md flex items-center ${
              wearableConnected 
                ? 'bg-green-500/20 text-green-400 border border-green-500/30' 
                : 'bg-gray-800 text-white hover:bg-gray-700'
            } transition-colors`}
          >
            <span className="mr-2">{wearableConnected ? '✓ Wearable Connected' : 'Connect Wearable'}</span>
          </button>
        </div>
        
        {/* Success/Error Messages */}
        {successMessage && (
          <div className="mb-6 p-3 bg-green-900/20 border border-green-800/30 rounded-md">
            <p className="text-green-400">{successMessage}</p>
          </div>
        )}
        
        {errorMessage && (
          <div className="mb-6 p-3 bg-red-900/20 border border-red-800/30 rounded-md">
            <p className="text-red-400">{errorMessage}</p>
          </div>
        )}
        
        {/* Capability Categories */}
        <div className="space-y-8">
          {capabilityCategories.map((category) => (
            <div 
              key={category.name}
              className="bg-gray-900/40 backdrop-blur-md p-6 rounded-xl border border-gray-800"
            >
              <div className="flex items-center mb-6">
                <div className="w-10 h-10 rounded-full bg-yellow-500/20 text-yellow-400 flex items-center justify-center mr-3 text-xl">
                  {category.icon}
                </div>
                <h2 className="text-xl font-semibold">{category.name}</h2>
              </div>
              
              {/* Metrics Grid */}
              <div className="space-y-6">
                {category.metrics.length > 0 ? (
                  category.metrics.map((metric) => (
                    <div key={metric.id} className="border-t border-gray-800 pt-4">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-3">
                        <div>
                          <h3 className="text-lg font-medium">{metric.name}</h3>
                          <p className="text-sm text-gray-400">
                            {metric.unit} • {metric.higherIsBetter ? 'Higher is better' : 'Lower is better'}
                            {metric.isCustom && ' • Custom'}
                          </p>
                        </div>
                        
                        <button
                          onClick={() => handleAddAchievement(metric)}
                          className="px-4 py-2 bg-yellow-500/20 text-yellow-400 rounded-md hover:bg-yellow-500/30 transition-colors self-start md:self-center"
                        >
                          + Log Achievement
                        </button>
                      </div>
                      
                      {/* Achievement History */}
                      {capabilities[metric.id]?.length > 0 ? (
                        <div className="space-y-3 mt-3">
                          <div className="text-sm font-medium text-gray-300 mb-2">
                            Recent History
                          </div>
                          
                          <div className="space-y-2">
                            {capabilities[metric.id]?.slice(0, 3).map((record, index) => (
                              <div 
                                key={`${record.id}_${index}`}
                                className={`p-3 rounded-lg flex items-center ${
                                  record.isPR 
                                    ? 'bg-yellow-900/20 border border-yellow-800/30' 
                                    : 'bg-gray-800/50'
                                }`}
                              >
                                {record.imageUrl && (
                                  <div className="w-10 h-10 rounded overflow-hidden mr-3">
                                    <img 
                                      src={record.imageUrl} 
                                      alt="Achievement" 
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                )}
                                
                                <div className="flex-grow">
                                  <div className="flex justify-between items-start">
                                    <div className="font-medium">
                                      {record.value} {metric.unit}
                                      {record.isPR && (
                                        <span className="ml-2 text-xs bg-yellow-500/90 text-black px-1.5 py-0.5 rounded-sm">
                                          PR
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-sm text-gray-400">
                                      {new Date(record.date).toLocaleDateString()}
                                    </div>
                                  </div>
                                  
                                  {record.vitals && Object.keys(record.vitals).length > 0 && (
                                    <div className="text-xs text-gray-400 mt-1 flex gap-2">
                                      {record.vitals.rhr && (
                                        <span>RHR: {record.vitals.rhr}</span>
                                      )}
                                      {record.vitals.hrv && (
                                        <span>HRV: {record.vitals.hrv}</span>
                                      )}
                                      {record.vitals.sleep && (
                                        <span>Sleep: {record.vitals.sleep}</span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                          
                          {capabilities[metric.id]?.length > 3 && (
                            <button className="text-sm text-yellow-400 hover:text-yellow-300 transition-colors mt-2">
                              View all {capabilities[metric.id]?.length} records →
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="text-sm text-gray-500 italic">
                          No achievements logged yet
                        </div>
                      )}
                    </div>
                  ))
                ) : category.name === 'Custom' ? (
                  <div className="text-center py-6">
                    <p className="text-gray-400 mb-3">Add custom capabilities to track unique achievements</p>
                    <button
                      onClick={handleAddCustomCapability}
                      className="px-4 py-2 bg-gray-800 text-white rounded-md hover:bg-gray-700 transition-colors"
                    >
                      + Add Custom Capability
                    </button>
                  </div>
                ) : (
                  <div className="text-center py-6 text-gray-500">
                    No metrics in this category
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      
      {/* Add Achievement Modal */}
      {showAddModal && selectedCapability && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 max-w-lg w-full">
            <h3 className="text-xl font-semibold mb-2">Log New Achievement</h3>
            <p className="text-gray-400 text-sm mb-6">
              {selectedCapability.name} ({selectedCapability.unit})
            </p>
            
            <div className="space-y-4">
              {/* Achievement Value */}
              <div>
                <label htmlFor="value" className="block text-sm font-medium text-gray-300 mb-1">
                  Achievement Value
                </label>
                <input
                  type="text"
                  id="value"
                  value={newAchievement.value || ''}
                  onChange={(e) => handleNewAchievementChange('value', e.target.value)}
                  placeholder={selectedCapability.placeholder}
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500"
                />
              </div>
              
              {/* Date */}
              <div>
                <label htmlFor="date" className="block text-sm font-medium text-gray-300 mb-1">
                  Date Achieved
                </label>
                <input
                  type="date"
                  id="date"
                  value={newAchievement.date || ''}
                  onChange={(e) => handleNewAchievementChange('date', e.target.value)}
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500"
                />
              </div>
              
              {/* Vitals Section */}
              <div className="pt-2">
                <h4 className="text-sm font-medium text-gray-300 mb-3 flex items-center">
                  <span className="mr-2">Vitals Data</span>
                  <span className="text-xs text-gray-500">(Optional)</span>
                  
                  {wearableConnected && (
                    <button
                      onClick={() => connectToWearable('wearable')}
                      className="ml-auto text-xs bg-green-900/30 text-green-400 px-2 py-1 rounded-full"
                    >
                      Import from Wearable
                    </button>
                  )}
                </h4>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="rhr" className="block text-xs text-gray-400 mb-1">
                      Resting Heart Rate
                    </label>
                    <input
                      type="number"
                      id="rhr"
                      value={newAchievement.vitals?.rhr || ''}
                      onChange={(e) => handleVitalsChange('rhr', e.target.value)}
                      placeholder="BPM"
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500 text-sm"
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="hrv" className="block text-xs text-gray-400 mb-1">
                      HRV
                    </label>
                    <input
                      type="number"
                      id="hrv"
                      value={newAchievement.vitals?.hrv || ''}
                      onChange={(e) => handleVitalsChange('hrv', e.target.value)}
                      placeholder="ms"
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500 text-sm"
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="sleep" className="block text-xs text-gray-400 mb-1">
                      Sleep Quality
                    </label>
                    <input
                      type="number"
                      id="sleep"
                      value={newAchievement.vitals?.sleep || ''}
                      onChange={(e) => handleVitalsChange('sleep', e.target.value)}
                      placeholder="0-100"
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500 text-sm"
                    />
                  </div>
                </div>
              </div>
              
              {/* Notes */}
              <div>
                <label htmlFor="notes" className="block text-sm font-medium text-gray-300 mb-1">
                  Notes <span className="text-xs text-gray-500">(Optional)</span>
                </label>
                <textarea
                  id="notes"
                  value={newAchievement.notes || ''}
                  onChange={(e) => handleNewAchievementChange('notes', e.target.value)}
                  placeholder="Any additional details about your achievement..."
                  rows={3}
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500"
                />
              </div>
              
              {/* Image Upload */}
              <div>
                <label htmlFor="image" className="block text-sm font-medium text-gray-300 mb-2">
                  Photo Evidence <span className="text-xs text-gray-500">(Optional)</span>
                </label>
                
                {achievementImage ? (
                  <div className="mb-2 relative">
                    <img 
                      src={URL.createObjectURL(achievementImage)} 
                      alt="Achievement preview" 
                      className="w-full h-40 object-cover rounded-md"
                    />
                    <button 
                      onClick={() => setAchievementImage(null)}
                      className="absolute top-2 right-2 bg-black/60 text-white p-1 rounded-full"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-gray-700 rounded-md p-4 text-center">
                    <input
                      type="file"
                      id="image"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                    <label
                      htmlFor="image"
                      className="cursor-pointer flex flex-col items-center"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-gray-400 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <span className="text-sm text-gray-400">Click to upload photo</span>
                    </label>
                  </div>
                )}
              </div>
            </div>
            
            <div className="mt-6 flex space-x-3 justify-end">
              <button
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 bg-gray-800 text-gray-300 rounded-md hover:bg-gray-700"
              >
                Cancel
              </button>
              <button
                onClick={saveAchievement}
                disabled={isSubmitting || !newAchievement.value}
                className="px-4 py-2 bg-yellow-500 text-black font-medium rounded-md hover:bg-yellow-400 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Saving...' : 'Save Achievement'}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Add Custom Capability Modal */}
      {showCustomModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 max-w-md w-full">
            <h3 className="text-xl font-semibold mb-4">Create Custom Capability</h3>
            
            <div className="space-y-4">
              <div>
                <label htmlFor="custom-name" className="block text-sm font-medium text-gray-300 mb-1">
                  Capability Name
                </label>
                <input
                  type="text"
                  id="custom-name"
                  value={newCustomCapability.name || ''}
                  onChange={(e) => handleCustomCapabilityChange('name', e.target.value)}
                  placeholder="e.g., Box Jump, 100m Swim"
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500"
                />
              </div>
              
              <div>
                <label htmlFor="custom-unit" className="block text-sm font-medium text-gray-300 mb-1">
                  Unit of Measurement
                </label>
                <input
                  type="text"
                  id="custom-unit"
                  value={newCustomCapability.unit || ''}
                  onChange={(e) => handleCustomCapabilityChange('unit', e.target.value)}
                  placeholder="e.g., inches, seconds, kg"
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500"
                />
              </div>
              
              <div>
                <label htmlFor="custom-category" className="block text-sm font-medium text-gray-300 mb-1">
                  Category
                </label>
                <select
                  id="custom-category"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500"
                >
                  {capabilityCategories.map(cat => (
                    <option key={cat.name} value={cat.name}>{cat.name}</option>
                  ))}
                </select>
              </div>
              
              <div>
                <label htmlFor="custom-placeholder" className="block text-sm font-medium text-gray-300 mb-1">
                  Example Value
                </label>
                <input
                  type="text"
                  id="custom-placeholder"
                  value={newCustomCapability.placeholder || ''}
                  onChange={(e) => handleCustomCapabilityChange('placeholder', e.target.value)}
                  placeholder="e.g., 24 inches, 45 seconds"
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500"
                />
              </div>
              
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="custom-higher-better"
                  checked={newCustomCapability.higherIsBetter || false}
                  onChange={(e) => handleCustomCapabilityChange('higherIsBetter', e.target.checked)}
                  className="h-4 w-4 text-yellow-500 focus:ring-yellow-500 border-gray-700 rounded"
                />
                <label htmlFor="custom-higher-better" className="ml-2 block text-sm text-gray-300">
                  Higher values are better
                </label>
              </div>
            </div>
            
            <div className="mt-6 flex space-x-3 justify-end">
              <button
                onClick={() => setShowCustomModal(false)}
                className="px-4 py-2 bg-gray-800 text-gray-300 rounded-md hover:bg-gray-700"
              >
                Cancel
              </button>
              <button
                onClick={saveCustomCapability}
                disabled={isSubmitting || !newCustomCapability.name || !newCustomCapability.unit}
                className="px-4 py-2 bg-yellow-500 text-black font-medium rounded-md hover:bg-yellow-400 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Saving...' : 'Add Capability'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
} 