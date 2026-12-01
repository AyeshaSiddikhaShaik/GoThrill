# VEIL
### Go Beyond the Ordinary.

**VEIL** is an immersive experience discovery and reservation platform where people explore extraordinary digital and physical experiences and reserve their place in limited-capacity sessions.

From surreal visual environments to interactive art spaces, VEIL is designed to make discovering and booking experiences feel like entering another reality.

> Discover places that don't feel real. Reserve experiences that do.

---

## Overview

VEIL is being developed for the **Snovasys Fresher Hiring Challenge 2026**.

The project focuses on building a reliable event reservation backend that handles limited-capacity sessions, temporary seat holds, booking confirmation, cancellation, and concurrent requests without overselling.

The platform combines a distinctive immersive discovery experience with real backend engineering and database integrity.

## Core Features

- User registration and authentication
- Browse immersive experiences
- Experience details and scheduled sessions
- Live session availability
- Temporary reservation holds with expiration
- Hold countdown timer
- Secure booking confirmation
- Idempotent booking requests
- Reservation cancellation
- Automatic release of expired holds
- Personal booking dashboard
- Organizer experience management
- Concurrency-safe inventory management

## The Experience

VEIL features curated fictional experiences designed to demonstrate the reservation system:

| Experience | Concept |
|---|---|
| NOCTURNA | A world of shifting light, color and shadow |
| VOID | An interactive digital environment |
| LUNAR | A cosmic projection experience |
| THE LOST ROOM | A mystery-driven immersive environment |
| DREAMSCAPE | A surreal world blending digital and physical aesthetics |

*Experiences and seed data are fictional demonstration content.*

## Reservation Integrity

The reservation engine is the core of VEIL.

The system is designed around the following integrity requirements:

- **No overselling:** Database-level concurrency protection prevents reservations from exceeding session capacity.
- **Temporary holds:** Seats can be held for a limited period.
- **Expiry:** Expired holds release reserved inventory.
- **
