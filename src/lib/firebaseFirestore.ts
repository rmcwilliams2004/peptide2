import { db, auth, isMockAuth } from './firebaseAuth';
import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  query, 
  where, 
  orderBy, 
  getDocFromServer
} from 'firebase/firestore';
import { AuraProject } from '../types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid || null,
      email: auth?.currentUser?.email || null,
      emailVerified: auth?.currentUser?.emailVerified || null,
      isAnonymous: auth?.currentUser?.isAnonymous || null,
      tenantId: auth?.currentUser?.tenantId || null,
      providerInfo: auth?.currentUser?.providerData?.map((provider: any) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Check Connection to Firestore as demanded by validation specifications
export async function testConnection() {
  if (isMockAuth || !db) return;
  try {
    const pathForTest = 'test';
    await getDocFromServer(doc(db, pathForTest, 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("[Firebase] Warning: Client appears to be offline. Verify your Firebase configurations.");
    }
  }
}

/**
 * Saves or updates a project document inside Firestore
 */
export async function saveProjectFirestore(project: AuraProject): Promise<void> {
  if (isMockAuth || !db || !auth?.currentUser) {
    return;
  }
  const userId = auth.currentUser.uid;
  const pathForWrite = `projects/${project.project_id}`;
  
  try {
    const docRef = doc(db, 'projects', project.project_id);
    const payload = {
      project_id: project.project_id,
      project_name: project.project_name || 'Unnamed Project',
      date_created: project.date_created || new Date().toISOString(),
      date_modified: new Date().toISOString(),
      owner_id: userId,
      is_archived: !!project.is_archived,
      // Stringify or store nested arrays map structures safely
      transcript_history: project.transcript_history || [],
      saved_pdb_structures: project.saved_pdb_structures || {},
      peptide_notes: project.peptide_notes || {},
      timeline_events: project.timeline_events || [],
      candidates: project.candidates || [],
      params: project.params ? {
        targetReceptor: project.params.targetReceptor,
        initialCount: project.params.initialCount,
        kdThreshold: project.params.kdThreshold,
        vehicleType: project.params.vehicleType,
        bbbThreshold: project.params.bbbThreshold
      } : null
    };

    await setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, pathForWrite);
  }
}

/**
 * Fetches a single project by identifier
 */
export async function getProjectFirestore(projectId: string): Promise<AuraProject | null> {
  if (isMockAuth || !db || !auth?.currentUser) {
    return null;
  }
  const pathForGet = `projects/${projectId}`;
  
  try {
    const docRef = doc(db, 'projects', projectId);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) {
      return null;
    }
    const data = docSnap.data();
    return {
      project_id: data.project_id,
      project_name: data.project_name,
      date_created: data.date_created,
      date_modified: data.date_modified,
      transcript_history: data.transcript_history || [],
      saved_pdb_structures: data.saved_pdb_structures || {},
      peptide_notes: data.peptide_notes || {},
      timeline_events: data.timeline_events || [],
      candidates: data.candidates || [],
      params: data.params || undefined,
      is_archived: !!data.is_archived
    } as unknown as AuraProject;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, pathForGet);
    return null;
  }
}

/**
 * Lists user pre-clinical active (not archived) projects from Firestore
 */
export async function listProjectsFirestore(): Promise<AuraProject[]> {
  if (isMockAuth || !db || !auth?.currentUser) {
    return [];
  }
  const userId = auth.currentUser.uid;
  const pathForList = 'projects';
  
  try {
    const q = query(
      collection(db, 'projects'),
      where('owner_id', '==', userId),
      where('is_archived', '==', false)
    );
    const querySnapshot = await getDocs(q);
    const list: AuraProject[] = [];
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      list.push({
        project_id: data.project_id,
        project_name: data.project_name,
        date_created: data.date_created,
        date_modified: data.date_modified,
        transcript_history: data.transcript_history || [],
        saved_pdb_structures: data.saved_pdb_structures || {},
        peptide_notes: data.peptide_notes || {},
        timeline_events: data.timeline_events || [],
        candidates: data.candidates || [],
        params: data.params || undefined,
        is_archived: !!data.is_archived
      } as unknown as AuraProject);
    });
    // Sort client side as composite indexes may need setup
    return list.sort((a,b) => new Date(b.date_modified).getTime() - new Date(a.date_modified).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, pathForList);
    return [];
  }
}

/**
 * Marks a project as archived in the cloud
 */
export async function archiveProjectFirestore(projectId: string): Promise<void> {
  if (isMockAuth || !db || !auth?.currentUser) {
    return;
  }
  const pathForUpdate = `projects/${projectId}`;
  try {
    const docRef = doc(db, 'projects', projectId);
    await updateDoc(docRef, {
      is_archived: true,
      date_modified: new Date().toISOString()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, pathForUpdate);
  }
}
