/**
 * Mock data for Member Profile and Contribution History using local assets
 */
import { sampleAvatar } from "@/assets";

export const mockProfileData = {
  member: {
    id: "mem_ramesh_101",
    name: "Ramesh ",
    email: "ramesh@example.com",
    mobileNumber: "+91 98765 43210",
    building: "24 Sannathi Street",
    district: "Madurai",
    pinCode: "625001",
    address: "24 Sannathi Street, Madurai - 625001",
    profilePhotoUrl: sampleAvatar,
    hasRedBorder: false, // Set to true to test red border state
    fakePaymentCount: 0,
    isActive: true,
  },
  contributions: [
    {
      id: "contr_101",
      eventName: "Maha Shivaratri Mahotsavam 2026",
      amount: 1001,
      paymentMode: "UPI QR",
      status: "PENDING",
      isEventCancelled: false,
      createdAt: "2026-11-17T10:30:00Z",
    },
    {
      id: "contr_102",
      eventName: "Pradosham Abhishekam (10 Nov)",
      amount: 501,
      paymentMode: "UPI QR",
      status: "PAID",
      isEventCancelled: true, // Cancelled event test
      createdAt: "2026-11-08T18:00:00Z",
    },
    {
      id: "contr_103",
      eventName: "Deepavali Special Deeparadhana",
      amount: 2500,
      paymentMode: "UPI QR",
      status: "PAID",
      isEventCancelled: false,
      createdAt: "2026-10-28T09:15:00Z",
    },
    {
      id: "contr_104",
      eventName: "Navaratri Mahotsavam 2026",
      amount: 1500,
      paymentMode: "UPI QR",
      status: "PAID",
      isEventCancelled: false,
      createdAt: "2026-10-15T11:45:00Z",
    },
  ],
};
