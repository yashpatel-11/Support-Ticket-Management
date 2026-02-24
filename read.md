## Authentication

All protected endpoints require a JWT token.
Add the token in request headers:
Authorization: Bearer <your_token>


## Roles

- MANAGER → Full access
- SUPPORT → Assigned tickets only
- USER → Own tickets only

## Validation Rules

### Tickets
- Title ≥ 5 characters
- Description ≥ 10 characters
- Priority: LOW | MEDIUM | HIGH

### Comments
- Comment cannot be empty

-> Authentication 

POST http://localhost:3000/auth/login
Content-Type: application/json

{
  "email": "admin@example.com",
  "password": "Admin@123"
}

-> Users

POST   http://localhost:3000/users                      (Create - MANAGER only)
GET    http://localhost:3000/users                      (List - MANAGER only)

-> Tickets

POST   http://localhost:3000/tickets                    (Create)
GET    http://localhost:3000/tickets                    (List all)
PATCH  http://localhost:3000/tickets/4/assign           (Assign)
DELETE http://localhost:3000/tickets/4                  (Delete - MANAGER only)


-> Comments 

POST   http://localhost:3000/tickets/4/comments         (Create)
GET    http://localhost:3000/tickets/4/comments         (List)
PATCH  http://localhost:3000/comments/1                 (Update)
DELETE http://localhost:3000/comments/1                 (Delete)

create/update Body:
{
  "comment": "Your comment text"
}



