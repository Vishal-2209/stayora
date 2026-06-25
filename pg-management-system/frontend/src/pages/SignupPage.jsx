import { useState, useRef, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Webcam from 'react-webcam';
import api from '../services/api';

const SignupPage = () => {
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    name: '',
    phone: '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [imageSrc, setImageSrc] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const webcamRef = useRef(null);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const capture = useCallback(() => {
    const src = webcamRef.current.getScreenshot();
    setImageSrc(src);
    // Convert base64 to file
    fetch(src)
      .then(res => res.blob())
      .then(blob => {
        const file = new File([blob], 'face.jpg', { type: 'image/jpeg' });
        setImageFile(file);
      });
  }, [webcamRef]);

  const retake = () => {
    setImageSrc(null);
    setImageFile(null);
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    if (!imageFile) {
      setError('Please capture your face photo.');
      return;
    }
    setError('');
    setLoading(true);
    
    const submitData = new FormData();
    for (const key in formData) {
      submitData.append(key, formData[key]);
    }
    submitData.append('image', imageFile);

    try {
      await api.post('/register/', submitData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      alert('Registration successful! Please sign in.');
      navigate('/login');
    } catch (err) {
      console.error("Signup error:", err);
      if (err.response) {
        setError(err.response.data.error || 'Registration failed');
      } else {
        setError(`Error: ${err.message}`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      <h2 className="text-center text-3xl font-extrabold text-gray-900 mb-8">
        Create an Account
      </h2>
      {error && <div className="text-red-500 text-sm text-center mb-4">{error}</div>}
      <form onSubmit={handleSignup} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700">Full Name</label>
          <input type="text" name="name" required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" onChange={handleChange} />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Phone</label>
          <input type="text" name="phone" required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" onChange={handleChange} />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Email</label>
          <input type="email" name="email" required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" onChange={handleChange} />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Username</label>
          <input type="text" name="username" required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" onChange={handleChange} />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Password</label>
          <input type="password" name="password" required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" onChange={handleChange} />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Face Capture</label>
          {!imageSrc ? (
            <div className="flex flex-col items-center">
              <Webcam
                audio={false}
                ref={webcamRef}
                screenshotFormat="image/jpeg"
                className="w-full h-auto rounded-md border"
                videoConstraints={{ facingMode: "user" }}
              />
              <button type="button" onClick={capture} className="mt-2 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700">
                Capture Photo
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <img src={imageSrc} alt="Face" className="w-full h-auto rounded-md border" />
              <button type="button" onClick={retake} className="mt-2 bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600">
                Retake
              </button>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300"
        >
          {loading ? 'Registering...' : 'Sign Up'}
        </button>

        <div className="text-center mt-4">
          <Link to="/login" className="text-sm text-indigo-600 hover:text-indigo-500">
            Already have an account? Sign in
          </Link>
        </div>
      </form>
    </div>
  );
};

export default SignupPage;
