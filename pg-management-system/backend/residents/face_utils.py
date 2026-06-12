import cv2
import numpy as np
import logging

logger = logging.getLogger(__name__)

# Lazy initialization of the InsightFace app to avoid blocking import
app = None

def get_app():
    global app
    if app is None:
        try:
            from insightface.app import FaceAnalysis
            # Using 'buffalo_sc' instead of 'buffalo_l' as it is significantly smaller (~16MB) 
            # and requires far less RAM to load, preventing Out of Memory (OOM) crashes on Render's free tier.
            app = FaceAnalysis(name='buffalo_sc')
            app.prepare(ctx_id=-1, det_size=(640, 640)) # Use CPU (-1) for broader compatibility
        except Exception as e:
            logger.error(f"Error loading InsightFace: {e}")
    return app

def get_face_embedding(image_path):
    face_app = get_app()
    if not face_app:
        return None, "Face recognition model not loaded."
        
    img = cv2.imread(image_path)
    if img is None:
        return None, "Invalid image format or path."

    # Check for blurriness using variance of Laplacian
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    variance = cv2.Laplacian(gray, cv2.CV_64F).var()
    if variance < 50:  # Threshold for blurriness
        return None, f"Image is too blurry (variance: {variance:.2f})."

    faces = face_app.get(img)
    if not faces:
        return None, "No face detected in the image."
    
    if len(faces) > 1:
        return None, "Multiple faces detected. Please upload an image with only one face."

    face = faces[0]
    return face.embedding.tolist(), None

def average_embeddings(embeddings_list):
    if not embeddings_list:
        return None
    
    np_embeddings = np.array(embeddings_list)
    avg_embedding = np.mean(np_embeddings, axis=0)
    return avg_embedding.tolist()
