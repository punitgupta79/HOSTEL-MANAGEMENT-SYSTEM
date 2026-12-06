import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Search, Wrench, BedDouble } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  DataTable,
  Input,
  Modal,
  Select,
  formatStatusLabel,
  statusToBadgeTone,
  useToast,
} from '@/components/ui';
import { useAuth } from '@/features/authentication/AuthContext';
import {
  addBedToRoom,
  listBuildings,
  listFloors,
  listRoomsWithOccupancy,
  saveRoomWithBeds,
  updateBedStatus,
} from '@/services/hostelService';
import { formatCurrency, sanitizeErrorMessage } from '@/utils/format';
import type { Bed, Room } from '@/types/domain';

const roomSchema = z.object({
  building_id: z.string().min(1, 'Select building'),
  floor_id: z.string().min(1, 'Select floor'),
  room_number: z.string().trim().min(1, 'Room number is required'),
  room_type: z.string().trim().min(1, 'Room type is required'),
  capacity: z.coerce.number().int().min(1).max(24),
  monthly_rent: z.coerce.number().min(0),
  security_deposit: z.coerce.number().min(0),
  facilities_text: z.string().optional(),
  operational_status: z.enum(['operational', 'maintenance', 'inactive']),
});

export default function RoomsPage() {
  const { activeHostelId, can } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [buildingFilter, setBuildingFilter] = useState('all');
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [selectedRoomForBeds, setSelectedRoomForBeds] = useState<Room | null>(null);
  const [newBedCode, setNewBedCode] = useState('');

  const canManageRooms = can('rooms:manage');

  const roomsQuery = useQuery({
    queryKey: ['rooms', activeHostelId],
    queryFn: () => listRoomsWithOccupancy(activeHostelId!),
    enabled: Boolean(activeHostelId),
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

  const roomForm = useForm({
    resolver: zodResolver(roomSchema),
    defaultValues: {
      building_id: '',
      floor_id: '',
      room_number: '',
      room_type: '2-Sharing AC',
      capacity: 2,
      monthly_rent: 8500,
      security_deposit: 10000,
      facilities_text: 'Wi-Fi, Wardrobe, Study Desk',
      operational_status: 'operational' as const,
    },
  });

  const selectedBuildingId = roomForm.watch('building_id');
  const buildingFloors = useMemo(
    () => (floorsQuery.data ?? []).filter((f) => !selectedBuildingId || f.building_id === selectedBuildingId),
    [floorsQuery.data, selectedBuildingId]
  );

  const openRoomModal = (room?: Room) => {
    const defaultBuilding = room?.building_id || buildingsQuery.data?.[0]?.id || '';
    const defaultFloor =
      room?.floor_id ||
      (floorsQuery.data ?? []).find((f) => f.building_id === defaultBuilding)?.id ||
      '';

    setEditingRoom(room ?? null);
    roomForm.reset({
      building_id: defaultBuilding,
      floor_id: defaultFloor,
      room_number: room?.room_number ?? '',
      room_type: room?.room_type ?? '2-Sharing AC',
      capacity: room?.capacity ?? 2,
      monthly_rent: room?.monthly_rent ?? 8500,
      security_deposit: room?.security_deposit ?? 10000,
      facilities_text: room?.facilities.join(', ') ?? 'Wi-Fi, Wardrobe, Study Desk',
      operational_status: room?.operational_status ?? 'operational',
    });
    setRoomModalOpen(true);
  };

  const handleSaveRoom = roomForm.handleSubmit(async (values) => {
    if (!activeHostelId) return;
    try {
      const facilities = (values.facilities_text ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await saveRoomWithBeds({
        id: editingRoom?.id,
        hostel_id: activeHostelId,
        building_id: values.building_id,
        floor_id: values.floor_id,
        room_number: values.room_number,
        room_type: values.room_type,
        capacity: values.capacity,
        monthly_rent: values.monthly_rent,
        security_deposit: values.security_deposit,
        facilities,
        operational_status: values.operational_status,
        autoCreateBeds: !editingRoom,
      });

      await queryClient.invalidateQueries({ queryKey: ['rooms', activeHostelId] });
      setRoomModalOpen(false);
      pushToast({ title: editingRoom ? 'Room updated' : 'Room and beds created', tone: 'success' });
    } catch (err) {
      pushToast({ title: 'Could not save room', description: sanitizeErrorMessage(err), tone: 'error' });
    }
  });

  const handleToggleRoomMaintenance = async (room: Room) => {
    const nextStatus = room.operational_status === 'maintenance' ? 'operational' : 'maintenance';
    try {
      await saveRoomWithBeds({
        id: room.id,
        hostel_id: room.hostel_id,
        building_id: room.building_id,
        floor_id: room.floor_id,
        room_number: room.room_number,
        room_type: room.room_type,
        capacity: room.capacity,
        monthly_rent: room.monthly_rent,
        security_deposit: room.security_deposit,
        facilities: room.facilities,
        operational_status: nextStatus,
        autoCreateBeds: false,
      });
      await queryClient.invalidateQueries({ queryKey: ['rooms', activeHostelId] });
      pushToast({
        title: `Room ${room.room_number} marked ${nextStatus}`,
        tone: 'info',
      });
    } catch (err) {
      pushToast({ title: 'Update failed', description: sanitizeErrorMessage(err), tone: 'error' });
    }
  };

  const handleBedStatusChange = async (bed: Bed, nextStatus: 'operational' | 'maintenance') => {
    try {
      await updateBedStatus(bed.id, nextStatus);
      await queryClient.invalidateQueries({ queryKey: ['rooms', activeHostelId] });
      pushToast({ title: `Bed ${bed.bed_code} updated`, tone: 'success' });
    } catch (err) {
      pushToast({ title: 'Bed update failed', description: sanitizeErrorMessage(err), tone: 'error' });
    }
  };

  const handleAddBed = async () => {
    if (!selectedRoomForBeds || !activeHostelId || !newBedCode.trim()) return;
    try {
      await addBedToRoom({
        hostel_id: activeHostelId,
        room_id: selectedRoomForBeds.id,
        bed_code: newBedCode.trim(),
      });
      setNewBedCode('');
      await queryClient.invalidateQueries({ queryKey: ['rooms', activeHostelId] });
      pushToast({ title: 'Bed added', tone: 'success' });
    } catch (err) {
      pushToast({ title: 'Could not add bed', description: sanitizeErrorMessage(err), tone: 'error' });
    }
  };

  const filteredRooms = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (roomsQuery.data ?? []).filter((r) => {
      if (buildingFilter !== 'all' && r.building_id !== buildingFilter) return false;
      if (statusFilter !== 'all' && r.derived_status !== statusFilter) return false;
      if (
        term &&
        !r.room_number.toLowerCase().includes(term) &&
        !r.room_type.toLowerCase().includes(term)
      ) {
        return false;
      }
      return true;
    });
  }, [roomsQuery.data, search, buildingFilter, statusFilter]);

  const syncedSelectedRoom = useMemo(
    () => (roomsQuery.data ?? []).find((r) => r.id === selectedRoomForBeds?.id) ?? null,
    [roomsQuery.data, selectedRoomForBeds]
  );

  return (
    <div className="stack-lg">
      <PageHeader
        title="Rooms & Bed Inventory"
        subtitle="Manage room types, capacities, monthly rent, facilities, and real-time bed occupancy."
        actions={
          canManageRooms ? (
            <Button
              leftIcon={<Plus size={16} />}
              disabled={!activeHostelId || (floorsQuery.data?.length ?? 0) === 0}
              onClick={() => openRoomModal()}
            >
              Create Room
            </Button>
          ) : null
        }
      />

      <div className="toolbar">
        <div className="toolbar-group">
          <div className="search-input-wrap">
            <Search size={16} className="search-input-icon" />
            <Input
              aria-label="Search rooms"
              placeholder="Search room number or type..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select
            aria-label="Filter by building"
            value={buildingFilter}
            onChange={(e) => setBuildingFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Buildings' },
              ...(buildingsQuery.data ?? []).map((b) => ({ value: b.id, label: b.name })),
            ]}
            style={{ width: 170 }}
          />
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'available', label: 'Available' },
              { value: 'partially_occupied', label: 'Partially Occupied' },
              { value: 'full', label: 'Full' },
              { value: 'maintenance', label: 'Maintenance' },
            ]}
            style={{ width: 180 }}
          />
        </div>
      </div>

      <DataTable<Room>
        data={filteredRooms}
        rowKey={(r) => r.id}
        isLoading={roomsQuery.isLoading}
        error={roomsQuery.error ? sanitizeErrorMessage(roomsQuery.error) : null}
        emptyTitle="No rooms match your filter"
        emptyDescription="Configure buildings and floors first, then create rooms with individual beds."
        columns={[
          {
            key: 'room',
            header: 'Room',
            render: (r) => (
              <div>
                <div style={{ fontWeight: 700 }}>{r.room_number}</div>
                <div className="field-hint">
                  {r.building?.name ?? 'Building'} • {r.floor?.label ?? 'Floor'}
                </div>
              </div>
            ),
          },
          { key: 'type', header: 'Type', render: (r) => r.room_type },
          {
            key: 'occupancy',
            header: 'Beds (Occupied / Cap)',
            render: (r) => (
              <span className="tabular-nums">
                {r.occupied_beds ?? 0} / {r.capacity} ({r.available_beds ?? 0} open)
              </span>
            ),
          },
          {
            key: 'rent',
            header: 'Monthly Rent',
            render: (r) => <span className="tabular-nums">{formatCurrency(r.monthly_rent)}</span>,
          },
          {
            key: 'status',
            header: 'Derived Status',
            render: (r) => (
              <Badge tone={statusToBadgeTone(r.derived_status ?? 'available')}>
                {formatStatusLabel(r.derived_status ?? 'available')}
              </Badge>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: (r) => (
              <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<BedDouble size={14} />}
                  onClick={() => setSelectedRoomForBeds(r)}
                >
                  Beds ({r.beds?.length ?? 0})
                </Button>
                {canManageRooms ? (
                  <>
                    <Button
                      size="sm"
                      variant="ghost"
                      leftIcon={<Wrench size={14} />}
                      onClick={() => handleToggleRoomMaintenance(r)}
                    >
                      {r.operational_status === 'maintenance' ? 'Restore' : 'Maintenance'}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => openRoomModal(r)}>
                      Edit
                    </Button>
                  </>
                ) : null}
              </div>
            ),
          },
        ]}
      />

      {/* Room Create/Edit Modal */}
      <Modal
        open={roomModalOpen}
        onClose={() => setRoomModalOpen(false)}
        title={editingRoom ? `Edit Room ${editingRoom.room_number}` : 'Create Room'}
        description="Operational beds are automatically provisioned up to room capacity on creation."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRoomModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="room-form" loading={roomForm.formState.isSubmitting}>
              Save Room
            </Button>
          </>
        }
      >
        <form id="room-form" onSubmit={handleSaveRoom} className="stack-md">
          <div className="grid-2">
            <Select
              label="Building"
              options={(buildingsQuery.data ?? []).map((b) => ({ value: b.id, label: b.name }))}
              error={roomForm.formState.errors.building_id?.message}
              {...roomForm.register('building_id')}
            />
            <Select
              label="Floor"
              options={buildingFloors.map((f) => ({ value: f.id, label: f.label }))}
              error={roomForm.formState.errors.floor_id?.message}
              {...roomForm.register('floor_id')}
            />
          </div>
          <div className="grid-2">
            <Input
              label="Room Number"
              placeholder="101"
              error={roomForm.formState.errors.room_number?.message}
              {...roomForm.register('room_number')}
            />
            <Input
              label="Room Type"
              placeholder="2-Sharing AC"
              error={roomForm.formState.errors.room_type?.message}
              {...roomForm.register('room_type')}
            />
          </div>
          <div className="grid-3">
            <Input
              label="Capacity (Beds)"
              type="number"
              error={roomForm.formState.errors.capacity?.message}
              {...roomForm.register('capacity')}
            />
            <Input
              label="Monthly Rent"
              type="number"
              error={roomForm.formState.errors.monthly_rent?.message}
              {...roomForm.register('monthly_rent')}
            />
            <Input
              label="Security Deposit"
              type="number"
              error={roomForm.formState.errors.security_deposit?.message}
              {...roomForm.register('security_deposit')}
            />
          </div>
          <Input
            label="Facilities (comma-separated)"
            placeholder="Wi-Fi, AC, Attached Bath, Desk"
            {...roomForm.register('facilities_text')}
          />
          <Select
            label="Operational Status"
            options={[
              { value: 'operational', label: 'Operational' },
              { value: 'maintenance', label: 'Maintenance Hold' },
              { value: 'inactive', label: 'Inactive' },
            ]}
            {...roomForm.register('operational_status')}
          />
        </form>
      </Modal>

      {/* Bed Inventory Modal */}
      <Modal
        open={Boolean(syncedSelectedRoom)}
        onClose={() => setSelectedRoomForBeds(null)}
        title={syncedSelectedRoom ? `Beds — Room ${syncedSelectedRoom.room_number}` : 'Beds'}
        description={
          syncedSelectedRoom
            ? `Capacity: ${syncedSelectedRoom.capacity} beds • Derived status: ${formatStatusLabel(
                syncedSelectedRoom.derived_status ?? 'available'
              )}`
            : undefined
        }
        size="lg"
      >
        {syncedSelectedRoom ? (
          <div className="stack-md">
            <div className="bed-grid">
              {(syncedSelectedRoom.beds ?? []).map((bed) => {
                const status = bed.derived_status ?? 'available';
                return (
                  <div key={bed.id} className={`bed-tile is-${status}`}>
                    <div className="row-between">
                      <strong>{bed.bed_code}</strong>
                      <Badge tone={statusToBadgeTone(status)}>{formatStatusLabel(status)}</Badge>
                    </div>
                    <div className="field-hint">
                      {bed.active_resident_name ? bed.active_resident_name : 'Unassigned'}
                    </div>
                    {canManageRooms && status !== 'occupied' ? (
                      <div style={{ marginTop: 6 }}>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            handleBedStatusChange(
                              bed,
                              bed.operational_status === 'maintenance' ? 'operational' : 'maintenance'
                            )
                          }
                        >
                          {bed.operational_status === 'maintenance' ? 'Mark Ready' : 'Hold'}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {canManageRooms &&
            (syncedSelectedRoom.beds?.length ?? 0) < syncedSelectedRoom.capacity ? (
              <Card compact title="Add Bed Slot">
                <div className="row-wrap">
                  <div style={{ flex: 1, minWidth: 160 }}>
                    <Input
                      placeholder={`${syncedSelectedRoom.room_number}-B${
                        (syncedSelectedRoom.beds?.length ?? 0) + 1
                      }`}
                      value={newBedCode}
                      onChange={(e) => setNewBedCode(e.target.value)}
                    />
                  </div>
                  <Button onClick={handleAddBed}>Add Bed</Button>
                </div>
              </Card>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
