'use client'

import { useState, useReducer, useMemo } from 'react'
import { useAccount } from 'wagmi'
import { useRouter } from 'next/navigation'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { logger } from '@/lib/logger'
import { DocumentTextIcon, CameraIcon, CheckCircleIcon, ShieldCheckIcon, UserIcon, HomeIcon, CalendarIcon, GlobeAltIcon, MapPinIcon, BuildingOfficeIcon, IdentificationIcon } from '@heroicons/react/24/outline'

type KYCStep = 1 | 2 | 3

interface KYCFormData {
  fullName: string
  dateOfBirth: string
  nationality: string
  address: string
  city: string
  state: string
  pincode: string
  idType: 'passport' | 'aadhar' | 'dl' | ''
  idNumber: string
  idFrontImage: File | null
  idBackImage: File | null
  addressProofType: 'utility' | 'bank' | 'rental' | ''
  addressProofImage: File | null
  selfieImage: File | null
}

// Validation functions
const validateAadhar = (value: string): string | null => {
  const cleaned = value.replace(/\s/g, '')
  if (!/^\d{12}$/.test(cleaned)) {
    return 'Aadhar number must be exactly 12 digits'
  }
  return null
}

const validatePassport = (value: string): string | null => {
  // Indian passport format: A1234567 (1 letter + 7 digits) or A12 34567
  const cleaned = value.replace(/\s/g, '').toUpperCase()
  if (!/^[A-Z]\d{7}$/.test(cleaned)) {
    return 'Passport format: 1 letter followed by 7 digits (e.g., A1234567)'
  }
  return null
}

const validateDrivingLicense = (value: string): string | null => {
  // Indian DL format: State code + 2 digits + year + 7 digits (e.g., DL-06-2023-1234567)
  // Or simpler: State code + numbers (e.g., DL-06-2023-1234567 or DL0620231234567)
  const cleaned = value.replace(/[-\s]/g, '').toUpperCase()
  if (cleaned.length < 10 || cleaned.length > 20) {
    return 'Driving License format: State code followed by numbers (e.g., DL-06-2023-1234567)'
  }
  if (!/^[A-Z]{2}\d+$/.test(cleaned)) {
    return 'Driving License must start with 2 letters (state code) followed by numbers'
  }
  return null
}

// Form state reducer for KYC submission
type FormAction =
  | { type: 'SET_STEP'; payload: KYCStep }
  | { type: 'UPDATE_FORM_DATA'; payload: Partial<KYCFormData> }
  | { type: 'RESET_FORM' }

interface FormState {
  currentStep: KYCStep
  formData: KYCFormData
}

const formReducer = (state: FormState, action: FormAction): FormState => {
  switch (action.type) {
    case 'SET_STEP':
      return { ...state, currentStep: action.payload }
    case 'UPDATE_FORM_DATA':
      return { ...state, formData: { ...state.formData, ...action.payload } }
    case 'RESET_FORM':
      return {
        currentStep: 1,
        formData: {
          fullName: '',
          dateOfBirth: '',
          nationality: 'Indian',
          address: '',
          city: '',
          state: '',
          pincode: '',
          idType: '',
          idNumber: '',
          idFrontImage: null,
          idBackImage: null,
          addressProofType: '',
          addressProofImage: null,
          selfieImage: null,
        },
      }
    default:
      return state
  }
}

// Submission state reducer
type SubmissionAction =
  | { type: 'SET_UPLOADING_IPFS'; payload: boolean }
  | { type: 'SET_SUBMITTING'; payload: boolean }
  | { type: 'SET_SUCCESS'; payload: boolean }
  | { type: 'SET_SUBMIT_ERROR'; payload: string | null }
  | { type: 'RESET_SUBMISSION' }

interface SubmissionState {
  uploadingToIPFS: boolean
  isSubmitting: boolean
  isSuccess: boolean
  submitError: string | null
}

const submissionReducer = (state: SubmissionState, action: SubmissionAction): SubmissionState => {
  switch (action.type) {
    case 'SET_UPLOADING_IPFS':
      return { ...state, uploadingToIPFS: action.payload }
    case 'SET_SUBMITTING':
      return { ...state, isSubmitting: action.payload }
    case 'SET_SUCCESS':
      return { ...state, isSuccess: action.payload }
    case 'SET_SUBMIT_ERROR':
      return { ...state, submitError: action.payload }
    case 'RESET_SUBMISSION':
      return {
        uploadingToIPFS: false,
        isSubmitting: false,
        isSuccess: false,
        submitError: null,
      }
    default:
      return state
  }
}

export function KYCSubmissionContent() {
  const router = useRouter()
  const { address } = useAccount()
  
  // Form state with reducer
  const [formState, formDispatch] = useReducer(formReducer, {
    currentStep: 1,
    formData: {
      fullName: '',
      dateOfBirth: '',
      nationality: 'Indian',
      address: '',
      city: '',
      state: '',
      pincode: '',
      idType: '',
      idNumber: '',
      idFrontImage: null,
      idBackImage: null,
      addressProofType: '',
      addressProofImage: null,
      selfieImage: null,
    },
  })

  // Submission state with reducer
  const [submissionState, submissionDispatch] = useReducer(submissionReducer, {
    uploadingToIPFS: false,
    isSubmitting: false,
    isSuccess: false,
    submitError: null,
  })

  // Validation errors (keep as useState since they're derived/computed)
  const [idNumberError, setIdNumberError] = useState<string | null>(null)
  const [pincodeError, setPincodeError] = useState<string | null>(null)

  // Extract values for easier access
  const { currentStep, formData } = formState
  const { uploadingToIPFS, isSubmitting, isSuccess, submitError } = submissionState

  // Helper functions to dispatch actions
  const setCurrentStep = (step: KYCStep) => formDispatch({ type: 'SET_STEP', payload: step })
  const setFormData = (updates: Partial<KYCFormData>) => formDispatch({ type: 'UPDATE_FORM_DATA', payload: updates })
  const setUploadingToIPFS = (value: boolean) => submissionDispatch({ type: 'SET_UPLOADING_IPFS', payload: value })
  const setIsSubmitting = (value: boolean) => submissionDispatch({ type: 'SET_SUBMITTING', payload: value })
  const setIsSuccess = (value: boolean) => submissionDispatch({ type: 'SET_SUCCESS', payload: value })
  const setSubmitError = (error: string | null) => submissionDispatch({ type: 'SET_SUBMIT_ERROR', payload: error })

  const handleFileChange = (field: keyof KYCFormData, file: File | null) => {
    setFormData({ ...formData, [field]: file })
  }

  const handleIdNumberChange = (value: string) => {
    setFormData({ ...formData, idNumber: value })
    
    // Validate based on ID type
    if (!formData.idType) {
      setIdNumberError(null)
      return
    }

    if (!value.trim()) {
      setIdNumberError(null)
      return
    }

    let error: string | null = null
    switch (formData.idType) {
      case 'aadhar':
        error = validateAadhar(value)
        break
      case 'passport':
        error = validatePassport(value)
        break
      case 'dl':
        error = validateDrivingLicense(value)
        break
    }
    setIdNumberError(error)
  }

  const handleIdTypeChange = (idType: 'passport' | 'aadhar' | 'dl') => {
    setFormData({ ...formData, idType, idNumber: '' })
    setIdNumberError(null)
  }

  // Get placeholder and helper text based on ID type
  const getIdNumberPlaceholder = (): string => {
    switch (formData.idType) {
      case 'aadhar':
        return '1234 5678 9012'
      case 'passport':
        return 'A1234567'
      case 'dl':
        return 'DL-06-2023-1234567'
      default:
        return 'Enter your ID number'
    }
  }

  const getIdNumberHelperText = (): string => {
    switch (formData.idType) {
      case 'aadhar':
        return 'Example: 1234 5678 9012 (12 digits, spaces optional)'
      case 'passport':
        return 'Example: A1234567 (1 letter + 7 digits)'
      case 'dl':
        return 'Example: DL-06-2023-1234567 (State code + numbers)'
      default:
        return 'Select an ID type to see format requirements'
    }
  }

  const handlePincodeChange = (value: string) => {
    // Only allow digits
    const digitsOnly = value.replace(/\D/g, '')
    setFormData({ ...formData, pincode: digitsOnly })
    
    if (!digitsOnly) {
      setPincodeError(null)
      return
    }

    if (digitsOnly.length !== 6) {
      setPincodeError('Pincode must be exactly 6 digits')
    } else {
      setPincodeError(null)
    }
  }

  const uploadToIPFS = async (): Promise<string> => {
    setUploadingToIPFS(true)
    try {
      logger.info('Preparing documents for IPFS upload...')

      if (!formData.idFrontImage || !formData.addressProofImage || !formData.selfieImage) {
        throw new Error('Missing required files')
      }

      const uploadData = new FormData()
      uploadData.append('idFront', formData.idFrontImage)
      if (formData.idBackImage) {
        uploadData.append('idBack', formData.idBackImage)
      }
      uploadData.append('addressProof', formData.addressProofImage)
      uploadData.append('selfie', formData.selfieImage)

      const metadata = {
        wallet_address: address,
        full_name: formData.fullName,
        id_type: formData.idType,
        id_number: formData.idNumber,
        address_proof_type: formData.addressProofType,
        uploaded_at: new Date().toISOString()
      }
      uploadData.append('metadata', JSON.stringify(metadata))

      const response = await fetch('/api/ipfs/upload-kyc', {
        method: 'POST',
        body: uploadData
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.details || data.error || 'Failed to upload to IPFS')
      }

      logger.info('Documents uploaded to IPFS', { ipfsHash: data.ipfsHash })
      return data.ipfsHash

    } catch (error: any) {
      logger.error('IPFS upload failed', error)
      throw new Error('Failed to upload documents: ' + error.message)
    } finally {
      setUploadingToIPFS(false)
    }
  }

  const handleSubmitKYC = async () => {
    if (!address) return

    setIsSubmitting(true)
    setSubmitError(null)

    try {
      logger.info('Starting KYC submission', { address })

      const documentHash = await uploadToIPFS()

      const response = await fetch('/api/kyc/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wallet_address: address,
          full_name: formData.fullName,
          date_of_birth: formData.dateOfBirth,
          nationality: formData.nationality,
          address: formData.address,
          city: formData.city,
          state: formData.state,
          pincode: formData.pincode,
          id_type: formData.idType,
          id_number: formData.idNumber,
          address_proof_type: formData.addressProofType,
          document_hash: documentHash,
          status: 'PENDING'
        })
      })

      const data = await response.json()

      if (response.ok) {
        logger.info('KYC submitted successfully')
        setIsSuccess(true)
        setTimeout(() => {
          router.push('/dashboard')
        }, 2000)
      } else {
        setSubmitError(data.details || data.error || 'Failed to submit KYC')
      }
    } catch (error: any) {
      logger.error('KYC submission error', error)
      setSubmitError(error.message || 'Network error. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const isStep1Valid = formData.fullName && formData.dateOfBirth && formData.address && 
                       formData.city && formData.state && formData.pincode && formData.pincode.length === 6 && !pincodeError
  const isStep2Valid = formData.idType && formData.idNumber && formData.idFrontImage && !idNumberError
  const isStep3Valid = formData.addressProofType && formData.addressProofImage && formData.selfieImage

  if (isSuccess) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 bg-gradient-to-br from-green-50 via-white to-blue-50">
        <Card className="max-w-md w-full text-center shadow-2xl border-0 overflow-hidden">
          <div className="bg-gradient-to-br from-green-500 to-emerald-600 p-8 -m-6 mb-6">
            <div className="relative">
              <CheckCircleIcon className="w-20 h-20 text-white mx-auto animate-bounce" />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-20 h-20 bg-white/20 rounded-full animate-ping"></div>
              </div>
            </div>
          </div>
          <div className="px-6 pb-6">
            <h2 className="text-3xl font-bold mb-3 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
              KYC Submitted Successfully!
            </h2>
            <p className="text-gray-600 mb-6 text-lg">
              Your documents are under review. We'll notify you within 24-48 hours.
            </p>
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl p-4 mb-6 border border-green-200">
              <p className="text-sm text-green-800 font-medium">
                ✓ Documents uploaded securely to IPFS
              </p>
            </div>
            <Button 
              onClick={() => router.push('/dashboard')} 
              fullWidth
              className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-semibold py-3 shadow-lg hover:shadow-xl transition-all"
            >
              Go to Dashboard
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gradient-to-br from-blue-50 via-white to-purple-50 py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl mb-6 shadow-lg">
            <ShieldCheckIcon className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-5xl font-bold mb-4 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            KYC Verification
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Complete your identity verification to start investing in premium real estate
          </p>
        </div>

        {/* Progress Steps */}
        <div className="mb-12 bg-white rounded-2xl shadow-xl p-8 border border-gray-100">
          <div className="flex justify-between items-center relative">
            {/* Progress Line Background */}
            <div className="absolute top-5 left-0 right-0 h-1 bg-gray-200 rounded-full -z-0" style={{ margin: '0 2.5rem' }}></div>
            {/* Progress Line Fill */}
            <div 
              className="absolute top-5 left-0 h-1 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full transition-all duration-500 -z-0"
              style={{ 
                width: `${((currentStep - 1) / 3) * 100}%`,
                margin: '0 2.5rem'
              }}
            ></div>
            
            {[
              { num: 1, label: 'Personal Info', icon: UserIcon },
              { num: 2, label: 'ID Verification', icon: DocumentTextIcon },
              { num: 3, label: 'Address Proof', icon: HomeIcon },
              { num: 4, label: 'Submit', icon: CheckCircleIcon }
            ].map((step, index) => {
              const isActive = currentStep >= step.num
              const isCurrent = currentStep === step.num
              const Icon = step.icon
              
              return (
                <div key={step.num} className="flex flex-col items-center flex-1 relative z-10">
                  <div className={`flex items-center justify-center w-14 h-14 rounded-full font-bold text-lg transition-all duration-300 ${
                    isActive 
                      ? 'bg-gradient-to-br from-blue-500 to-purple-600 text-white shadow-lg scale-110' 
                      : 'bg-gray-200 text-gray-400'
                  } ${isCurrent ? 'ring-4 ring-blue-200 ring-offset-2' : ''}`}>
                    {step.num < 4 ? (
                      <span>{step.num}</span>
                    ) : (
                      <CheckCircleIcon className="w-7 h-7" />
                    )}
                  </div>
                  <div className="mt-3 text-center">
                    <div className={`text-sm font-semibold ${
                      isActive ? 'text-blue-600' : 'text-gray-400'
                    }`}>
                      {step.label}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Step 1: Personal Information */}
        {currentStep === 1 && (
          <Card className="shadow-xl border-0 overflow-hidden">
            <div className="bg-gradient-to-r from-blue-500 to-purple-600 p-6 -m-6 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                  <UserIcon className="w-6 h-6 text-white" />
                </div>
                <h2 className="text-2xl font-bold text-white">Personal Information</h2>
              </div>
            </div>
            <div className="space-y-6 px-6 pb-6">
              <Input
                label="Full Name"
                placeholder="As per government ID"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                leftIcon={<UserIcon className="w-5 h-5" />}
                required
              />
              
              <div className="grid md:grid-cols-2 gap-6">
                <Input
                  label="Date of Birth"
                  type="date"
                  value={formData.dateOfBirth}
                  onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                  leftIcon={<CalendarIcon className="w-5 h-5" />}
                  required
                />
                <Input
                  label="Nationality"
                  value={formData.nationality}
                  onChange={(e) => setFormData({ ...formData, nationality: e.target.value })}
                  leftIcon={<GlobeAltIcon className="w-5 h-5" />}
                  required
                />
              </div>

              <Input
                label="Residential Address"
                placeholder="House/Flat number, Street name"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                leftIcon={<MapPinIcon className="w-5 h-5" />}
                required
              />

              <div className="grid md:grid-cols-3 gap-6">
                <Input
                  label="City"
                  placeholder="Enter city"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  leftIcon={<BuildingOfficeIcon className="w-5 h-5" />}
                  required
                />
                <Input
                  label="State"
                  placeholder="Enter state"
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  leftIcon={<MapPinIcon className="w-5 h-5" />}
                  required
                />
                <Input
                  label="Pincode"
                  type="text"
                  placeholder="123456"
                  value={formData.pincode}
                  onChange={(e) => handlePincodeChange(e.target.value)}
                  leftIcon={<MapPinIcon className="w-5 h-5" />}
                  error={pincodeError || undefined}
                  helperText={!pincodeError && formData.pincode ? 'Example: 123456 (6 digits)' : undefined}
                  maxLength={6}
                  required
                />
              </div>

              <div className="flex justify-end pt-6 border-t border-gray-100">
                <Button 
                  onClick={() => setCurrentStep(2)}
                  disabled={!isStep1Valid}
                  className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold px-8 py-3 shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next: ID Verification →
                </Button>
              </div>
            </div>
          </Card>
        )}

        {/* Step 2: ID Verification */}
        {currentStep === 2 && (
          <Card className="shadow-xl border-0 overflow-hidden">
            <div className="bg-gradient-to-r from-purple-500 to-pink-600 p-6 -m-6 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                  <DocumentTextIcon className="w-6 h-6 text-white" />
                </div>
                <h2 className="text-2xl font-bold text-white">Identity Verification</h2>
              </div>
            </div>
            <div className="space-y-6 px-6 pb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select ID Type *
                </label>
                <div className="grid md:grid-cols-3 gap-4">
                  {[
                    { value: 'aadhar', label: 'Aadhar Card', color: 'from-blue-500 to-blue-600' },
                    { value: 'passport', label: 'Passport', color: 'from-purple-500 to-purple-600' },
                    { value: 'dl', label: 'Driving License', color: 'from-green-500 to-green-600' }
                  ].map((option) => (
                    <div
                      key={option.value}
                      className={`cursor-pointer rounded-xl p-6 text-center transition-all duration-300 border-2 ${
                        formData.idType === option.value 
                          ? `bg-gradient-to-br ${option.color} text-white border-transparent shadow-lg scale-105` 
                          : 'bg-white border-gray-200 hover:border-purple-300 hover:shadow-md'
                      }`}
                      onClick={() => handleIdTypeChange(option.value as any)}
                    >
                      <DocumentTextIcon className={`w-10 h-10 mx-auto mb-3 ${
                        formData.idType === option.value ? 'text-white' : 'text-purple-500'
                      }`} />
                      <div className={`font-semibold ${
                        formData.idType === option.value ? 'text-white' : 'text-gray-700'
                      }`}>
                        {option.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <Input
                  label="ID Number"
                  placeholder={getIdNumberPlaceholder()}
                  value={formData.idNumber}
                  onChange={(e) => handleIdNumberChange(e.target.value)}
                  leftIcon={<IdentificationIcon className="w-5 h-5" />}
                  error={idNumberError || undefined}
                  helperText={formData.idType ? getIdNumberHelperText() : undefined}
                  required
                />
                {formData.idType && !idNumberError && formData.idNumber && (
                  <div className="mt-2 flex items-center gap-2 text-sm text-green-600 bg-green-50 rounded-lg px-3 py-2 border border-green-200">
                    <CheckCircleIcon className="w-4 h-4 flex-shrink-0" />
                    <span>Format looks good!</span>
                  </div>
                )}
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-3">
                    Front Side *
                  </label>
                  <div className={`border-2 border-dashed rounded-xl p-8 text-center transition-all duration-300 ${
                    formData.idFrontImage 
                      ? 'border-green-400 bg-green-50' 
                      : 'border-gray-300 bg-gray-50 hover:border-purple-400 hover:bg-purple-50'
                  }`}>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileChange('idFrontImage', e.target.files?.[0] || null)}
                      className="hidden"
                      id="id-front"
                    />
                    <label htmlFor="id-front" className="cursor-pointer block">
                      <CameraIcon className={`w-14 h-14 mx-auto mb-3 ${
                        formData.idFrontImage ? 'text-green-500' : 'text-gray-400'
                      }`} />
                      <div className={`text-sm font-medium ${
                        formData.idFrontImage ? 'text-green-700' : 'text-gray-600'
                      }`}>
                        {formData.idFrontImage ? (
                          <span className="flex items-center justify-center gap-2">
                            <CheckCircleIcon className="w-5 h-5" />
                            {formData.idFrontImage.name}
                          </span>
                        ) : (
                          'Click to upload'
                        )}
                      </div>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-3">
                    Back Side (if applicable)
                  </label>
                  <div className={`border-2 border-dashed rounded-xl p-8 text-center transition-all duration-300 ${
                    formData.idBackImage 
                      ? 'border-green-400 bg-green-50' 
                      : 'border-gray-300 bg-gray-50 hover:border-purple-400 hover:bg-purple-50'
                  }`}>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileChange('idBackImage', e.target.files?.[0] || null)}
                      className="hidden"
                      id="id-back"
                    />
                    <label htmlFor="id-back" className="cursor-pointer block">
                      <CameraIcon className={`w-14 h-14 mx-auto mb-3 ${
                        formData.idBackImage ? 'text-green-500' : 'text-gray-400'
                      }`} />
                      <div className={`text-sm font-medium ${
                        formData.idBackImage ? 'text-green-700' : 'text-gray-600'
                      }`}>
                        {formData.idBackImage ? (
                          <span className="flex items-center justify-center gap-2">
                            <CheckCircleIcon className="w-5 h-5" />
                            {formData.idBackImage.name}
                          </span>
                        ) : (
                          'Click to upload'
                        )}
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex justify-between pt-6 border-t border-gray-100">
                <Button 
                  variant="ghost" 
                  onClick={() => setCurrentStep(1)}
                  className="text-gray-600 hover:text-gray-900 hover:bg-gray-100 px-6"
                >
                  ← Back
                </Button>
                <Button 
                  onClick={() => setCurrentStep(3)}
                  disabled={!isStep2Valid}
                  className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-semibold px-8 py-3 shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next: Address Proof →
                </Button>
              </div>
            </div>
          </Card>
        )}

        {/* Step 3: Address Proof */}
        {currentStep === 3 && (
          <Card className="shadow-xl border-0 overflow-hidden">
            <div className="bg-gradient-to-r from-pink-500 to-rose-600 p-6 -m-6 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                  <HomeIcon className="w-6 h-6 text-white" />
                </div>
                <h2 className="text-2xl font-bold text-white">Proof of Address & Selfie</h2>
              </div>
            </div>
            <div className="space-y-6 px-6 pb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Address Proof Type *
                </label>
                <div className="grid md:grid-cols-3 gap-4">
                  {[
                    { value: 'utility', label: 'Utility Bill', color: 'from-blue-500 to-blue-600' },
                    { value: 'bank', label: 'Bank Statement', color: 'from-green-500 to-green-600' },
                    { value: 'rental', label: 'Rental Agreement', color: 'from-orange-500 to-orange-600' }
                  ].map((option) => (
                    <div
                      key={option.value}
                      className={`cursor-pointer rounded-xl p-6 text-center transition-all duration-300 border-2 ${
                        formData.addressProofType === option.value 
                          ? `bg-gradient-to-br ${option.color} text-white border-transparent shadow-lg scale-105` 
                          : 'bg-white border-gray-200 hover:border-pink-300 hover:shadow-md'
                      }`}
                      onClick={() => setFormData({ ...formData, addressProofType: option.value as any })}
                    >
                      <DocumentTextIcon className={`w-10 h-10 mx-auto mb-3 ${
                        formData.addressProofType === option.value ? 'text-white' : 'text-pink-500'
                      }`} />
                      <div className={`font-semibold ${
                        formData.addressProofType === option.value ? 'text-white' : 'text-gray-700'
                      }`}>
                        {option.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-3">
                    Upload Address Proof *
                  </label>
                  <div className={`border-2 border-dashed rounded-xl p-8 text-center transition-all duration-300 ${
                    formData.addressProofImage 
                      ? 'border-green-400 bg-green-50' 
                      : 'border-gray-300 bg-gray-50 hover:border-pink-400 hover:bg-pink-50'
                  }`}>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={(e) => handleFileChange('addressProofImage', e.target.files?.[0] || null)}
                      className="hidden"
                      id="address-proof"
                    />
                    <label htmlFor="address-proof" className="cursor-pointer block">
                      <DocumentTextIcon className={`w-14 h-14 mx-auto mb-3 ${
                        formData.addressProofImage ? 'text-green-500' : 'text-gray-400'
                      }`} />
                      <div className={`text-sm font-medium ${
                        formData.addressProofImage ? 'text-green-700' : 'text-gray-600'
                      }`}>
                        {formData.addressProofImage ? (
                          <span className="flex items-center justify-center gap-2">
                            <CheckCircleIcon className="w-5 h-5" />
                            {formData.addressProofImage.name}
                          </span>
                        ) : (
                          'Click to upload'
                        )}
                      </div>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-3">
                    Upload Selfie *
                  </label>
                  <div className={`border-2 border-dashed rounded-xl p-8 text-center transition-all duration-300 ${
                    formData.selfieImage 
                      ? 'border-green-400 bg-green-50' 
                      : 'border-gray-300 bg-gray-50 hover:border-pink-400 hover:bg-pink-50'
                  }`}>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileChange('selfieImage', e.target.files?.[0] || null)}
                      className="hidden"
                      id="selfie"
                    />
                    <label htmlFor="selfie" className="cursor-pointer block">
                      <CameraIcon className={`w-14 h-14 mx-auto mb-3 ${
                        formData.selfieImage ? 'text-green-500' : 'text-gray-400'
                      }`} />
                      <div className={`text-sm font-medium ${
                        formData.selfieImage ? 'text-green-700' : 'text-gray-600'
                      }`}>
                        {formData.selfieImage ? (
                          <span className="flex items-center justify-center gap-2">
                            <CheckCircleIcon className="w-5 h-5" />
                            {formData.selfieImage.name}
                          </span>
                        ) : (
                          'Take a selfie'
                        )}
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-r from-yellow-50 to-amber-50 border-2 border-yellow-300 rounded-xl p-6 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-yellow-400 rounded-lg flex items-center justify-center flex-shrink-0">
                    <CameraIcon className="w-6 h-6 text-yellow-900" />
                  </div>
                  <div>
                    <h4 className="font-bold text-yellow-900 mb-3 text-lg">Selfie Guidelines</h4>
                    <ul className="text-sm text-yellow-800 space-y-2">
                      <li className="flex items-center gap-2">
                        <CheckCircleIcon className="w-4 h-4 text-yellow-600" />
                        Face should be clearly visible
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircleIcon className="w-4 h-4 text-yellow-600" />
                        Good lighting, no shadows
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircleIcon className="w-4 h-4 text-yellow-600" />
                        Remove sunglasses or hat
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              {submitError && (
                <div className="bg-gradient-to-r from-red-50 to-rose-50 border-2 border-red-300 rounded-xl p-5 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-red-500 rounded-lg flex items-center justify-center flex-shrink-0">
                      <span className="text-white text-xl">✕</span>
                    </div>
                    <p className="text-sm font-semibold text-red-900">
                      {submitError}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex justify-between pt-6 border-t border-gray-100">
                <Button 
                  variant="ghost" 
                  onClick={() => setCurrentStep(2)}
                  className="text-gray-600 hover:text-gray-900 hover:bg-gray-100 px-6"
                >
                  ← Back
                </Button>
                <Button 
                  onClick={handleSubmitKYC}
                  disabled={!isStep3Valid || isSubmitting}
                  isLoading={uploadingToIPFS || isSubmitting}
                  className="bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-700 hover:to-rose-700 text-white font-semibold px-8 py-3 shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {uploadingToIPFS ? 'Uploading to IPFS...' : 
                   isSubmitting ? 'Submitting KYC...' : 
                   'Submit KYC'}
                </Button>
              </div>
            </div>
          </Card>
        )}

        {/* Info Box */}
        <div className="mt-8 bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 border-2 border-blue-200 rounded-2xl p-6 shadow-lg">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center flex-shrink-0">
              <ShieldCheckIcon className="w-7 h-7 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-blue-900 mb-2 text-lg">Your Privacy Matters</h3>
              <p className="text-sm text-blue-800 leading-relaxed">
                All documents are encrypted and stored securely on IPFS (InterPlanetary File System). Your data will never be shared with third parties and remains completely decentralized.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
