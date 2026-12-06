import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Layers, Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  DataTable,
  ErrorAlert,
  Input,
  Modal,
  Select,
  useToast,
} from '@/components/ui';
import { useAuth } from '@/features/authentication/AuthContext';
import {
  createFloor,
  createOrUpdateHostel,
  listBuildings,
  listFloors,
  listHostels,
  saveBuilding,
} from '@/services/hostelService';
import { sanitizeErrorMessage } from '@/utils/format';
import type { Building, Floor, Hostel } from '@/types/domain';

const hostelSchema = z.object({
  name: z.string().trim().min(2, 'Hostel name is required'),
  code: z.string().trim().min(2, 'Code is required').max(12),
  address: z.string().trim().min(4, 'Address is required'),
  city: z.string().trim().min(2, 'City is required'),
  state: z.string().trim().min(2, 'State is required'),
  postal_code: z.string().trim().min(3, 'Postal code is required'),
  phone: z.string().trim().optional().or(z.literal('')),
  email: z.string().trim().email('Invalid email').optional().or(z.literal('')),
  total_capacity: z.coerce.number().int().min(0),
});

const buildingSchema = z.object({
  name: z.string().trim().min(2, 'Building name is required'),
  code: z.string().trim().min(1, 'Code is required').max(10),
  gender_policy: z.enum(['male', 'female', 'co_ed']),
  floors_count: z.coerce.number().int().min(1).max(40),
});

const floorSchema = z.object({
  building_id: z.string().min(1, 'Select a building'),
  floor_number: z.coerce.number().int().min(0).max(50),
  label: z.string().trim().min(1, 'Floor label is required'),
});

export default function HostelsPage() {
  const { activeHostelId, setActiveHostelId, hasRole, refreshProfile } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [hostelModalOpen, setHostelModalOpen] = useState(false);
  const [editingHostel, setEditingHostel] = useState<Hostel | null>(null);
  const [buildingModalOpen, setBuildingModalOpen] = useState(false);
  const [editingBuilding, setEditingBuilding] = useState<Building | null>(null);
  const [floorModalOpen, setFloorModalOpen] = useState(false);

  const hostelsQuery = useQuery({
    queryKey: ['hostels'],
    queryFn: listHostels,
  });

  const buildingsQuery = useQuery({
    queryKey: ['buildings', activeHostelId],
    queryFn: () => listBuildings(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const floorsQuery = useQuery({
    queryKey: ['floors', activeHostelId],
    queryFn: () => listFloors(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const hostelForm = useForm({
    resolver: zodResolver(hostelSchema),
    defaultValues: {
      name: '',
      code: '',
      address: '',
      city: '',
      state: '',
      postal_code: '',
      phone: '',
      email: '',
      total_capacity: 100,
    },
  });

  const buildingForm = useForm({
    resolver: zodResolver(buildingSchema),
    defaultValues: {
      name: '',
      code: '',
      gender_policy: 'co_ed' as const,
      floors_count: 3,
    },
  });

  const floorForm = useForm({
    resolver: zodResolver(floorSchema),
    defaultValues: {
      building_id: '',
      floor_number: 1,
      label: 'First Floor',
    },
  });

  const openHostelModal = (hostel?: Hostel) => {
    setEditingHostel(hostel ?? null);
    hostelForm.reset({
      name: hostel?.name ?? '',
      code: hostel?.code ?? '',
      address: hostel?.address ?? '',
      city: hostel?.city ?? '',
      state: hostel?.state ?? '',
      postal_code: hostel?.postal_code ?? '',
      phone: hostel?.phone ?? '',
      email: hostel?.email ?? '',
      total_capacity: hostel?.total_capacity ?? 100,
    });
    setHostelModalOpen(true);
  };

  const openBuildingModal = (building?: Building) => {
    setEditingBuilding(building ?? null);
    buildingForm.reset({
      name: building?.name ?? '',
      code: building?.code ?? '',
      gender_policy: building?.gender_policy ?? 'co_ed',
      floors_count: building?.floors_count ?? 3,
    });
    setBuildingModalOpen(true);
  };

  const handleSaveHostel = hostelForm.handleSubmit(async (values) => {
    try {
      const saved = await createOrUpdateHostel({
        id: editingHostel?.id,
        name: values.name,
        code: values.code.toUpperCase(),
        address: values.address,
        city: values.city,
        state: values.state,
        postal_code: values.postal_code,
        phone: values.phone || null,
        email: values.email || null,
        total_capacity: values.total_capacity,
        is_active: true,
      });
      await queryClient.invalidateQueries({ queryKey: ['hostels'] });
      await refreshProfile();
      setActiveHostelId(saved.id);
      setHostelModalOpen(false);
      pushToast({ title: editingHostel ? 'Hostel updated' : 'Hostel created', tone: 'success' });
    } catch (err) {
      pushToast({ title: 'Could not save hostel', description: sanitizeErrorMessage(err), tone: 'error' });
    }
  });

  const handleSaveBuilding = buildingForm.handleSubmit(async (values) => {
    if (!activeHostelId) return;
    try {
      await saveBuilding({
        id: editingBuilding?.id,
        hostel_id: activeHostelId,
        name: values.name,
        code: values.code.toUpperCase(),
        gender_policy: values.gender_policy,
        floors_count: values.floors_count,
        is_active: true,
      });
      await queryClient.invalidateQueries({ queryKey: ['buildings', activeHostelId] });
      setBuildingModalOpen(false);
      pushToast({ title: editingBuilding ? 'Building updated' : 'Building added', tone: 'success' });
    } catch (err) {
      pushToast({ title: 'Could not save building', description: sanitizeErrorMessage(err), tone: 'error' });
    }
  });

  const handleCreateFloor = floorForm.handleSubmit(async (values) => {
    if (!activeHostelId) return;
    try {
      await createFloor({
        hostel_id: activeHostelId,
        building_id: values.building_id,
        floor_number: values.floor_number,
        label: values.label,
        is_active: true,
      });
      await queryClient.invalidateQueries({ queryKey: ['floors', activeHostelId] });
      setFloorModalOpen(false);
      pushToast({ title: 'Floor added', tone: 'success' });
    } catch (err) {
      pushToast({ title: 'Could not create floor', description: sanitizeErrorMessage(err), tone: 'error' });
    }
  });

  const buildings = buildingsQuery.data ?? [];
  const floors = floorsQuery.data ?? [];
  const canManageHostels = hasRole(['super_admin']);

  return (
    <div className="stack-lg">
      <PageHeader
        title="Hostels, Buildings & Floors"
        subtitle="Configure multi-tenant hostel properties, wing buildings, and floor hierarchy."
        actions={
          <>
            {canManageHostels ? (
              <Button variant="secondary" leftIcon={<Building2 size={16} />} onClick={() => openHostelModal()}>
                New Hostel
              </Button>
            ) : null}
            <Button
              variant="secondary"
              leftIcon={<Layers size={16} />}
              disabled={!activeHostelId || buildings.length === 0}
              onClick={() => {
                floorForm.reset({
                  building_id: buildings[0]?.id ?? '',
                  floor_number: floors.length,
                  label: `Floor ${floors.length}`,
                });
                setFloorModalOpen(true);
              }}
            >
              Add Floor
            </Button>
            <Button
              variant="primary"
              leftIcon={<Plus size={16} />}
              disabled={!activeHostelId}
              onClick={() => openBuildingModal()}
            >
              Add Building
            </Button>
          </>
        }
      />

      {!activeHostelId && !hostelsQuery.isLoading ? (
        <ErrorAlert message="No active hostel found. Create a hostel organization to begin configuring buildings and rooms." />
      ) : null}

      {hostelsQuery.data && hostelsQuery.data.length > 0 ? (
        <Card title="Hostel Organizations">
          <DataTable<Hostel>
            data={hostelsQuery.data}
            rowKey={(h) => h.id}
            isLoading={hostelsQuery.isLoading}
            columns={[
              {
                key: 'name',
                header: 'Hostel',
                render: (h) => (
                  <div>
                    <div style={{ fontWeight: 600 }}>{h.name}</div>
                    <div className="field-hint">
                      {h.code} • {h.city}, {h.state}
                    </div>
                  </div>
                ),
              },
              { key: 'capacity', header: 'Capacity', render: (h) => `${h.total_capacity} beds` },
              {
                key: 'status',
                header: 'Status',
                render: (h) => (
                  <Badge tone={h.id === activeHostelId ? 'success' : 'neutral'}>
                    {h.id === activeHostelId ? 'Active Workspace' : h.is_active ? 'Active' : 'Inactive'}
                  </Badge>
                ),
              },
              {
                key: 'actions',
                header: 'Actions',
                align: 'right',
                render: (h) => (
                  <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
                    {h.id !== activeHostelId ? (
                      <Button size="sm" variant="secondary" onClick={() => setActiveHostelId(h.id)}>
                        Select
                      </Button>
                    ) : null}
                    {canManageHostels ? (
                      <Button size="sm" variant="ghost" onClick={() => openHostelModal(h)}>
                        Edit
                      </Button>
                    ) : null}
                  </div>
                ),
              },
            ]}
          />
        </Card>
      ) : null}

      <div className="grid-2">
        <Card title="Buildings">
          <DataTable<Building>
            data={buildings}
            rowKey={(b) => b.id}
            isLoading={buildingsQuery.isLoading}
            error={buildingsQuery.error ? sanitizeErrorMessage(buildingsQuery.error) : null}
            emptyTitle="No buildings yet"
            emptyDescription="Add the first building block for this hostel."
            columns={[
              {
                key: 'name',
                header: 'Building',
                render: (b) => (
                  <div>
                    <div style={{ fontWeight: 600 }}>{b.name}</div>
                    <div className="field-hint">Code: {b.code}</div>
                  </div>
                ),
              },
              {
                key: 'policy',
                header: 'Policy',
                render: (b) => <Badge tone="info">{b.gender_policy.replace('_', '-')}</Badge>,
              },
              { key: 'floors', header: 'Planned Floors', render: (b) => b.floors_count },
              {
                key: 'actions',
                header: '',
                align: 'right',
                render: (b) => (
                  <Button size="sm" variant="ghost" onClick={() => openBuildingModal(b)}>
                    Edit
                  </Button>
                ),
              },
            ]}
          />
        </Card>

        <Card title="Floors">
          <DataTable<Floor>
            data={floors}
            rowKey={(f) => f.id}
            isLoading={floorsQuery.isLoading}
            emptyTitle="No floors configured"
            emptyDescription="Add floors to a building before creating rooms."
            columns={[
              {
                key: 'building',
                header: 'Building',
                render: (f) => buildings.find((b) => b.id === f.building_id)?.name ?? '—',
              },
              { key: 'number', header: 'Floor #', render: (f) => f.floor_number },
              { key: 'label', header: 'Label', render: (f) => f.label },
            ]}
          />
        </Card>
      </div>

      {/* Hostel Modal */}
      <Modal
        open={hostelModalOpen}
        onClose={() => setHostelModalOpen(false)}
        title={editingHostel ? 'Edit Hostel' : 'Create Hostel'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setHostelModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="hostel-form" loading={hostelForm.formState.isSubmitting}>
              Save Hostel
            </Button>
          </>
        }
      >
        <form id="hostel-form" onSubmit={handleSaveHostel} className="stack-md">
          <div className="grid-2">
            <Input label="Hostel Name" error={hostelForm.formState.errors.name?.message} {...hostelForm.register('name')} />
            <Input label="Code" error={hostelForm.formState.errors.code?.message} {...hostelForm.register('code')} />
          </div>
          <Input label="Address" error={hostelForm.formState.errors.address?.message} {...hostelForm.register('address')} />
          <div className="grid-3">
            <Input label="City" error={hostelForm.formState.errors.city?.message} {...hostelForm.register('city')} />
            <Input label="State" error={hostelForm.formState.errors.state?.message} {...hostelForm.register('state')} />
            <Input label="Postal Code" error={hostelForm.formState.errors.postal_code?.message} {...hostelForm.register('postal_code')} />
          </div>
          <div className="grid-3">
            <Input label="Phone" {...hostelForm.register('phone')} />
            <Input label="Email" error={hostelForm.formState.errors.email?.message} {...hostelForm.register('email')} />
            <Input label="Target Capacity" type="number" {...hostelForm.register('total_capacity')} />
          </div>
        </form>
      </Modal>

      {/* Building Modal */}
      <Modal
        open={buildingModalOpen}
        onClose={() => setBuildingModalOpen(false)}
        title={editingBuilding ? 'Edit Building' : 'Add Building'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setBuildingModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="building-form" loading={buildingForm.formState.isSubmitting}>
              Save Building
            </Button>
          </>
        }
      >
        <form id="building-form" onSubmit={handleSaveBuilding} className="stack-md">
          <div className="grid-2">
            <Input label="Building Name" error={buildingForm.formState.errors.name?.message} {...buildingForm.register('name')} />
            <Input label="Code" error={buildingForm.formState.errors.code?.message} {...buildingForm.register('code')} />
          </div>
          <div className="grid-2">
            <Select
              label="Occupancy Policy"
              options={[
                { value: 'co_ed', label: 'Co-Ed' },
                { value: 'male', label: 'Male Wing' },
                { value: 'female', label: 'Female Wing' },
              ]}
              {...buildingForm.register('gender_policy')}
            />
            <Input label="Floors Count" type="number" {...buildingForm.register('floors_count')} />
          </div>
        </form>
      </Modal>

      {/* Floor Modal */}
      <Modal
        open={floorModalOpen}
        onClose={() => setFloorModalOpen(false)}
        title="Add Floor"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFloorModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="floor-form" loading={floorForm.formState.isSubmitting}>
              Add Floor
            </Button>
          </>
        }
      >
        <form id="floor-form" onSubmit={handleCreateFloor} className="stack-md">
          <Select
            label="Building"
            options={buildings.map((b) => ({ value: b.id, label: `${b.name} (${b.code})` }))}
            error={floorForm.formState.errors.building_id?.message}
            {...floorForm.register('building_id')}
          />
          <div className="grid-2">
            <Input label="Floor Number" type="number" {...floorForm.register('floor_number')} />
            <Input label="Floor Label" placeholder="Ground Floor / 1st Floor" {...floorForm.register('label')} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
